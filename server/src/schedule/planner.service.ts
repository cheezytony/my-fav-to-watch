import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { type DataSource, type EntityManager, In, MoreThan } from 'typeorm';
import { ValidationFailedException } from '../common/errors/app-exceptions.js';
import { AppLogger } from '../common/logging/app-logger.js';
import { type EntryStatus, LibraryEntryEntity } from '../library/library-entry.entity.js';
import { EpisodesService, episodeKey } from './episodes.service.js';
import {
  fillSeries,
  freeIntervals,
  type Interval,
  type SeriesQueue,
  slotWindows,
  type WeeklySlot,
} from './planning/fill-slots.js';
import { isTimeZone, localDayKey, MINUTE_MS } from './planning/zoned-time.js';
import { ScheduleSettingsEntity } from './schedule-settings.entity.js';
import { SeriesPlanEntity } from './series-plan.entity.js';
import { WatchEventEntity } from './watch-event.entity.js';

/** How far ahead series are filled in. Opening the calendar later tops it up. */
export const PLAN_HORIZON_DAYS = 28;

/** Weeknights 8 to 11 PM, weekends 2 to 11 PM, until someone sets their own. */
export const DEFAULT_SLOTS: WeeklySlot[] = [
  { day: 0, start: 14 * 60, end: 23 * 60 },
  ...[1, 2, 3, 4, 5].map((day) => ({ day, start: 20 * 60, end: 23 * 60 })),
  { day: 6, start: 14 * 60, end: 23 * 60 },
];

export const DEFAULT_EPISODES_PER_DAY = 2;

export type Settings = { timeZone: string; slots: WeeklySlot[]; episodesPerDay: number; saved: boolean };

const DAY_MS = 24 * 60 * MINUTE_MS;

/** Most episodes looked up ahead for one series in one fill. */
const MAX_QUEUE = 120;

export const zoneOrUtc = (timeZone: string | undefined): string =>
  timeZone && isTimeZone(timeZone) ? timeZone : 'UTC';

/** Episodes a series plan filled in and may still move: planned, not placed by hand, not started. */
export const isMovable = (event: WatchEventEntity, now: number): boolean =>
  event.planId !== null && !event.pinned && event.status === 'planned' && event.startsAt.getTime() > now;

const toInterval = (event: WatchEventEntity): Interval => ({
  start: event.startsAt.getTime(),
  end: event.endsAt.getTime(),
});

/**
 * Lays series episodes into someone's free watch time. Each fill reads what is fixed on the calendar
 * (films, anything placed by hand, anything under way or past) and moves only the episodes plans
 * filled in before, so their ids stay the same when their time does.
 */
@Injectable()
export class PlannerService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly episodes: EpisodesService,
    private readonly logger: AppLogger,
  ) {}

  async settingsFor(userId: string, fallbackZone?: string, manager?: EntityManager): Promise<Settings> {
    const row = await (manager ?? this.dataSource.manager).findOne(ScheduleSettingsEntity, { where: { userId } });

    return row
      ? { timeZone: row.timeZone, slots: row.slots, episodesPerDay: row.episodesPerDay, saved: true }
      : {
          timeZone: zoneOrUtc(fallbackZone),
          slots: DEFAULT_SLOTS,
          episodesPerDay: DEFAULT_EPISODES_PER_DAY,
          saved: false,
        };
  }

  /** Saves the starting watch times in the device's zone the first time someone schedules anything. */
  async ensureSettings(userId: string, timeZone: string | undefined, manager?: EntityManager): Promise<Settings> {
    const settings = await this.settingsFor(userId, timeZone, manager);

    if (!settings.saved) {
      await (manager ?? this.dataSource.manager)
        .createQueryBuilder()
        .insert()
        .into(ScheduleSettingsEntity)
        .values({ userId, timeZone: settings.timeZone, slots: settings.slots, episodesPerDay: settings.episodesPerDay })
        .orIgnore()
        .execute();
    }

    return { ...settings, saved: true };
  }

  async saveSettings(userId: string, input: Omit<Settings, 'saved'>): Promise<Settings> {
    if (!isTimeZone(input.timeZone)) {
      throw new ValidationFailedException({ timeZone: 'That time zone is not known.' });
    }

    const bad = input.slots.findIndex((slot) => slot.end <= slot.start);

    if (bad >= 0) {
      throw new ValidationFailedException({ [`slots.${bad}`]: 'A watch time has to end after it starts.' });
    }

    await this.dataSource.manager.upsert(
      ScheduleSettingsEntity,
      { userId, timeZone: input.timeZone, slots: input.slots, episodesPerDay: input.episodesPerDay, deletedAt: null },
      { conflictPaths: ['userId'] },
    );
    await this.fill(userId);

    return { ...input, saved: true };
  }

  /** Adds a title to the library, unwatched, unless it is there already. */
  async ensureInLibrary(userId: string, itemId: string, manager?: EntityManager): Promise<void> {
    await (manager ?? this.dataSource.manager)
      .createQueryBuilder()
      .insert()
      .into(LibraryEntryEntity)
      .values({ userId, itemId, status: 'unwatched', rating: 0, note: '', isPublic: true })
      .orIgnore()
      .execute();
  }

  /** Moves a library entry on to `status` if it is in one of the `from` statuses now. */
  async markLibrary(userId: string, itemId: string, status: EntryStatus, from: EntryStatus[]): Promise<void> {
    await this.dataSource.manager.update(LibraryEntryEntity, { userId, itemId, status: In(from) }, { status });
  }

  /**
   * The first time from `after` on, within watch times, where `minutes` fit with nothing fixed on,
   * or null when the next four weeks have none. `ignoreId` is the event being moved.
   */
  async nextFreeStart(
    userId: string,
    minutes: number,
    ignoreId: string | null,
    after = Date.now(),
  ): Promise<number | null> {
    const settings = await this.settingsFor(userId);
    const until = after + PLAN_HORIZON_DAYS * DAY_MS;
    const events = await this.dataSource.manager.find(WatchEventEntity, {
      where: { userId, status: 'planned', endsAt: MoreThan(new Date(after)) },
    });
    // Episodes a series filled in make way: they refill around whatever moves here.
    const busy = events.filter((event) => event.id !== ignoreId && !isMovable(event, after)).map(toInterval);
    const free = freeIntervals(slotWindows(settings.slots, settings.timeZone, after, until), busy);
    const step = 5 * MINUTE_MS;

    for (const interval of free) {
      const start = Math.ceil(interval.start / step) * step;

      if (start + minutes * MINUTE_MS <= interval.end) {
        return start;
      }
    }

    return null;
  }

  /**
   * Fills the next four weeks with series episodes. One fill per person at a time: a lock held for
   * the transaction keeps two fills from placing the same episode twice.
   */
  async fill(userId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`schedule:${userId}`]);
      await this.fillWith(manager, userId);
    });
  }

  private async fillWith(manager: EntityManager, userId: string): Promise<void> {
    const now = Date.now();
    const settings = await this.settingsFor(userId, undefined, manager);
    const plans = await manager.find(SeriesPlanEntity, {
      where: { userId, status: 'active' },
      order: { createdAt: 'ASC' },
    });
    const current = await manager.find(WatchEventEntity, { where: { userId, endsAt: MoreThan(new Date(now)) } });
    const movable = current.filter((event) => isMovable(event, now));
    const movableIds = new Set(movable.map((event) => event.id));
    const planEvents =
      plans.length === 0
        ? []
        : await manager.find(WatchEventEntity, { where: { userId, itemId: In(plans.map((plan) => plan.itemId)) } });
    const queues: SeriesQueue[] = [];
    /** Plans whose episodes could not be read: their placed episodes stay where they are this time. */
    const stuck = new Set<string>();

    for (const plan of plans) {
      const mine = planEvents.filter(
        (event) => event.itemId === plan.itemId && event.season !== null && event.episode !== null,
      );
      const fixed = mine.filter(
        (event) => event.status === 'watched' || (event.status === 'planned' && !movableIds.has(event.id)),
      );
      const skip = new Set(fixed.map((event) => episodeKey(event.season as number, event.episode as number)));
      const fixedPerDay: Record<string, number> = {};

      for (const event of fixed.filter((entry) => entry.status === 'planned')) {
        const day = localDayKey(event.startsAt, settings.timeZone);

        fixedPerDay[day] = (fixedPerDay[day] ?? 0) + 1;
      }

      try {
        const { episodes, finished } = await this.episodes.upcoming(
          plan.itemId,
          { season: plan.startSeason, episode: plan.startEpisode },
          Math.min(plan.episodesPerDay * PLAN_HORIZON_DAYS, MAX_QUEUE),
          skip,
        );

        if (episodes.length === 0 && finished) {
          // Everything from where they started is watched or on the calendar: nothing left to fill.
          const left = mine.some((event) => event.status === 'planned');

          if (!left) {
            plan.status = 'done';
            await manager.save(plan);
            await manager.update(
              LibraryEntryEntity,
              { userId, itemId: plan.itemId, status: In(['unwatched', 'in-progress']) },
              { status: 'finished' },
            );
          }
        }

        queues.push({ planId: plan.id, perDay: plan.episodesPerDay, episodes, fixedPerDay });
      } catch (error) {
        stuck.add(plan.id);
        this.logger.warn(
          { msg: 'Could not read episodes to fill a series', itemId: plan.itemId, err: (error as Error).message },
          PlannerService.name,
        );
      }
    }

    const moving = movable.filter((event) => !stuck.has(event.planId as string));
    const movingIds = new Set(moving.map((event) => event.id));
    const busy = current.filter((event) => event.status === 'planned' && !movingIds.has(event.id)).map(toInterval);
    const free = freeIntervals(
      slotWindows(settings.slots, settings.timeZone, now, now + PLAN_HORIZON_DAYS * DAY_MS),
      busy,
    );
    const placements = fillSeries(free, queues, settings.timeZone);
    const byKey = new Map(
      moving.map((event) => [`${event.planId}|${episodeKey(event.season ?? 0, event.episode ?? 0)}`, event]),
    );
    const fresh: Partial<WatchEventEntity>[] = [];

    for (const placement of placements) {
      const key = `${placement.planId}|${episodeKey(placement.season, placement.episode)}`;
      const existing = byKey.get(key);

      if (existing) {
        byKey.delete(key);

        if (existing.startsAt.getTime() !== placement.start || existing.endsAt.getTime() !== placement.end) {
          await manager.update(WatchEventEntity, existing.id, {
            startsAt: new Date(placement.start),
            endsAt: new Date(placement.end),
            episodeTitle: placement.title,
          });
        }

        continue;
      }

      const plan = plans.find((entry) => entry.id === placement.planId) as SeriesPlanEntity;

      fresh.push({
        userId,
        itemId: plan.itemId,
        planId: placement.planId,
        season: placement.season,
        episode: placement.episode,
        episodeTitle: placement.title,
        startsAt: new Date(placement.start),
        endsAt: new Date(placement.end),
        status: 'planned',
        pinned: false,
      });
    }

    // Leftover fill-ins are the plan's own working, not anything someone made, so they go for good.
    if (byKey.size > 0) {
      await manager.delete(
        WatchEventEntity,
        [...byKey.values()].map((event) => event.id),
      );
    }

    if (fresh.length > 0) {
      await manager.insert(WatchEventEntity, fresh);
    }
  }
}
