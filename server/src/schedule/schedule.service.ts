import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { type DataSource, In, IsNull, LessThan, MoreThan, Not, type Repository } from 'typeorm';
import { CacheService } from '../cache/cache.service.js';
import { ConflictException, NotFoundException, ValidationFailedException } from '../common/errors/app-exceptions.js';
import { MediaItemEntity } from '../media/media-item.entity.js';
import type {
  CreateSeriesPlanDto,
  CreateWatchEventDto,
  SaveScheduleSettingsDto,
  UpdateSeriesPlanDto,
  UpdateWatchEventDto,
} from './dto/schedule.dto.js';
import { EpisodesService, minutesFromDetail, type EpisodeInfo, type SeasonInfo } from './episodes.service.js';
import { PlannerService, type Settings } from './planner.service.js';
import { MINUTE_MS } from './planning/zoned-time.js';
import { toSeriesPlanView, toWatchEventView, type SeriesPlanView, type WatchEventView } from './schedule.view.js';
import { SeriesPlanEntity } from './series-plan.entity.js';
import { WatchEventEntity } from './watch-event.entity.js';

/** Used for a film the catalog saved no runtime for. */
export const FALLBACK_FILM_MINUTES = 120;

/** The longest sitting someone can put on the calendar. */
const MAX_EVENT_MINUTES = 12 * 60;

/** The widest window one calendar read covers: a month view with the days around it. */
const MAX_RANGE_DAYS = 62;

/** How often opening the calendar tops up series fills, per person. */
const REFILL_EVERY_SECONDS = 60 * 60;

const DAY_MS = 24 * 60 * MINUTE_MS;

const parseTime = (value: string, field: string): number => {
  const time = Date.parse(value);

  if (Number.isNaN(time)) {
    throw new ValidationFailedException({ [field]: 'That is not a date and time.' });
  }

  return time;
};

/**
 * The watch calendar: watch times, films and episodes placed by hand, series filling the rest, and
 * the answers to "did you watch it?". Every change that frees or takes time refills the series.
 */
@Injectable()
export class ScheduleService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(WatchEventEntity) private readonly events: Repository<WatchEventEntity>,
    @InjectRepository(SeriesPlanEntity) private readonly plans: Repository<SeriesPlanEntity>,
    @InjectRepository(MediaItemEntity) private readonly items: Repository<MediaItemEntity>,
    private readonly planner: PlannerService,
    private readonly episodes: EpisodesService,
    private readonly cache: CacheService,
  ) {}

  settings(userId: string, timeZone?: string): Promise<Settings> {
    return this.planner.settingsFor(userId, timeZone);
  }

  saveSettings(userId: string, input: SaveScheduleSettingsDto): Promise<Settings> {
    return this.planner.saveSettings(userId, {
      timeZone: input.timeZone,
      slots: input.slots.map(({ day, start, end }) => ({ day, start, end })),
      episodesPerDay: input.episodesPerDay ?? 2,
    });
  }

  /** Events that overlap from–to, oldest first. Tops up series fills at most once an hour. */
  async list(userId: string, from: string, to: string): Promise<WatchEventView[]> {
    const [start, end] = [parseTime(from, 'from'), parseTime(to, 'to')];

    if (end <= start || end - start > MAX_RANGE_DAYS * DAY_MS) {
      throw new ValidationFailedException({ to: `Ask for up to ${MAX_RANGE_DAYS} days at a time.` });
    }

    await this.cache.getOrSet(`schedule:${userId}:refilled`, REFILL_EVERY_SECONDS, async () => {
      await this.planner.fill(userId);

      return true;
    });

    const rows = await this.events.find({
      where: { userId, startsAt: LessThan(new Date(end)), endsAt: MoreThan(new Date(start)) },
      relations: { item: true },
      order: { startsAt: 'ASC' },
    });

    return rows.map((row) => toWatchEventView(row));
  }

  /** Events that ended without an answer yet, newest first. */
  async awaitingAnswer(userId: string): Promise<WatchEventView[]> {
    const rows = await this.events.find({
      where: { userId, status: 'planned', endsAt: LessThan(new Date()) },
      relations: { item: true },
      order: { endsAt: 'DESC' },
      take: 20,
    });

    return rows.map((row) => toWatchEventView(row));
  }

  async get(userId: string, id: string): Promise<WatchEventView> {
    return toWatchEventView(await this.find(userId, id, true));
  }

  async create(userId: string, input: CreateWatchEventDto): Promise<WatchEventView> {
    const item = await this.items.findOne({ where: { id: input.itemId } });

    if (!item) {
      throw new NotFoundException('That title', 'UNKNOWN_TITLE');
    }

    if (item.kind !== 'movie' && item.kind !== 'show') {
      throw new ValidationFailedException({ itemId: 'Only films and shows go on the watch calendar.' });
    }

    let episode: EpisodeInfo | null = null;

    if (item.kind === 'show') {
      if (!input.season || !input.episode) {
        throw new ValidationFailedException({ episode: 'Pick an episode.' });
      }

      episode = await this.episodes.episode(item.id, { season: input.season, episode: input.episode });
    }

    const startsAt = parseTime(input.startsAt, 'startsAt');
    const minutes = episode?.minutes ?? minutesFromDetail(item.detail) ?? FALLBACK_FILM_MINUTES;
    const endsAt = input.endsAt ? parseTime(input.endsAt, 'endsAt') : startsAt + minutes * MINUTE_MS;

    this.checkLength(startsAt, endsAt);
    await this.planner.ensureSettings(userId, input.timeZone);

    const plan = episode
      ? await this.plans.findOne({ where: { userId, itemId: item.id }, select: { id: true } })
      : null;
    const saved = await this.events.save(
      this.events.create({
        userId,
        itemId: item.id,
        planId: plan?.id ?? null,
        season: episode?.season ?? null,
        episode: episode?.episode ?? null,
        episodeTitle: episode?.title ?? null,
        startsAt: new Date(startsAt),
        endsAt: new Date(endsAt),
        status: 'planned',
        pinned: true,
      }),
    );

    await this.planner.ensureInLibrary(userId, item.id);
    await this.planner.fill(userId);

    return this.get(userId, saved.id);
  }

  /** Moves an event, which pins it there, records whether it was watched, or hands it back to its series. */
  async update(userId: string, id: string, changes: UpdateWatchEventDto): Promise<WatchEventView> {
    const event = await this.find(userId, id);

    if (changes.startsAt !== undefined || changes.endsAt !== undefined) {
      const length = event.endsAt.getTime() - event.startsAt.getTime();
      const startsAt = changes.startsAt ? parseTime(changes.startsAt, 'startsAt') : event.startsAt.getTime();
      const endsAt = changes.endsAt ? parseTime(changes.endsAt, 'endsAt') : startsAt + length;

      this.checkLength(startsAt, endsAt);
      event.startsAt = new Date(startsAt);
      event.endsAt = new Date(endsAt);
      event.pinned = true;

      // Moving something already answered into the future plans it again.
      if (changes.status === undefined && endsAt > Date.now() && event.status !== 'planned') {
        this.reopen(event);
      }
    }

    if (changes.status !== undefined) {
      await this.answer(event, changes.status);
    }

    if (changes.pinned !== undefined) {
      if (!changes.pinned && !event.planId) {
        throw new ValidationFailedException({ pinned: 'Only an episode a series fills in can go back to the series.' });
      }

      event.pinned = changes.pinned;
    }

    await this.events.save(event);
    await this.planner.fill(userId);

    return this.get(userId, id);
  }

  /**
   * Moves an event to a time they picked, or to the next free watch time it fits in. An episode a
   * series filled in stays the series' to move, so it goes to the front of the series' free time.
   */
  async reschedule(userId: string, id: string, startsAt?: string): Promise<WatchEventView> {
    const event = await this.find(userId, id);
    const length = event.endsAt.getTime() - event.startsAt.getTime();
    const start = startsAt
      ? parseTime(startsAt, 'startsAt')
      : await this.planner.nextFreeStart(userId, Math.ceil(length / MINUTE_MS), event.id);

    if (start === null) {
      throw new ConflictException(
        'NO_FREE_TIME',
        'There is no free watch time in the next four weeks. Pick a time instead.',
      );
    }

    this.checkLength(start, start + length);
    event.startsAt = new Date(start);
    event.endsAt = new Date(start + length);
    event.pinned = startsAt ? true : event.pinned;
    this.reopen(event);
    await this.reactivatePlan(event);
    await this.events.save(event);
    await this.planner.fill(userId);

    return this.get(userId, id);
  }

  async remove(userId: string, id: string): Promise<{ id: string }> {
    const event = await this.find(userId, id);

    await this.events.softRemove(event);
    await this.planner.fill(userId);

    return { id };
  }

  /** Puts a removed event back, for Undo. */
  async restore(userId: string, id: string): Promise<WatchEventView> {
    const event = await this.events.findOne({ where: { id, userId, deletedAt: Not(IsNull()) }, withDeleted: true });

    if (!event) {
      throw new NotFoundException('That watch');
    }

    await this.events.restore(event.id);
    await this.planner.fill(userId);

    return this.get(userId, id);
  }

  async seriesList(userId: string): Promise<SeriesPlanView[]> {
    const plans = await this.plans.find({ where: { userId }, relations: { item: true }, order: { createdAt: 'ASC' } });

    if (plans.length === 0) {
      return [];
    }

    const upcoming = await this.events.find({
      where: { userId, planId: In(plans.map((plan) => plan.id)), status: 'planned', startsAt: MoreThan(new Date()) },
      order: { startsAt: 'ASC' },
    });

    return plans.map((plan) => {
      const mine = upcoming.filter((event) => event.planId === plan.id);

      return toSeriesPlanView(plan, mine[0] ?? null, mine.length);
    });
  }

  /** Starts filling watch times with a show, from the episode they pick or the first. */
  async startSeries(userId: string, input: CreateSeriesPlanDto): Promise<SeriesPlanView> {
    const item = await this.items.findOne({ where: { id: input.itemId } });

    if (!item) {
      throw new NotFoundException('That title', 'UNKNOWN_TITLE');
    }

    if (item.kind !== 'show') {
      throw new ValidationFailedException({ itemId: 'Only shows fill your watch times episode by episode.' });
    }

    if (await this.plans.exists({ where: { userId, itemId: item.id } })) {
      throw new ConflictException('ALREADY_PLANNED', 'That show is already on your schedule.');
    }

    const settings = await this.planner.ensureSettings(userId, input.timeZone);
    const start = { season: input.season ?? 1, episode: input.episode ?? 1 };

    // Fails with a 404 when the show has no such episode, before anything is saved.
    await this.episodes.episode(item.id, start);

    const plan = await this.plans.save(
      this.plans.create({
        userId,
        itemId: item.id,
        startSeason: start.season,
        startEpisode: start.episode,
        episodesPerDay: input.episodesPerDay ?? settings.episodesPerDay,
        status: 'active',
      }),
    );

    // Episodes of it already on the calendar by hand now count as the plan's.
    await this.events.update({ userId, itemId: item.id, planId: IsNull() }, { planId: plan.id });
    await this.planner.ensureInLibrary(userId, item.id);
    await this.planner.fill(userId);

    return this.seriesView(userId, plan.id);
  }

  async updateSeries(userId: string, id: string, changes: UpdateSeriesPlanDto): Promise<SeriesPlanView> {
    const plan = await this.findPlan(userId, id);

    if (changes.season !== undefined || changes.episode !== undefined) {
      const start = { season: changes.season ?? plan.startSeason, episode: changes.episode ?? 1 };

      await this.episodes.episode(plan.itemId, start);
      plan.startSeason = start.season;
      plan.startEpisode = start.episode;
      plan.status = plan.status === 'paused' ? 'paused' : 'active';
    }

    if (changes.episodesPerDay !== undefined) {
      plan.episodesPerDay = changes.episodesPerDay;
    }

    if (changes.status !== undefined) {
      plan.status = changes.status;
    }

    await this.plans.save(plan);
    await this.planner.fill(userId);

    return this.seriesView(userId, id);
  }

  /** Stops a series: its filled-in episodes come off the calendar; past ones and ones placed by hand stay. */
  async stopSeries(userId: string, id: string): Promise<{ id: string }> {
    const plan = await this.findPlan(userId, id);

    plan.status = 'paused';
    await this.plans.save(plan);
    await this.planner.fill(userId);
    await this.plans.softRemove(plan);

    return { id };
  }

  seasons(itemId: string): Promise<SeasonInfo[]> {
    return this.episodes.seasons(itemId);
  }

  seasonEpisodes(itemId: string, season: number): Promise<EpisodeInfo[]> {
    return this.episodes.season(itemId, season);
  }

  /** Records watched, missed, or not answered yet, and keeps the library in step. */
  private async answer(event: WatchEventEntity, status: WatchEventEntity['status']): Promise<void> {
    if (status === 'planned') {
      this.reopen(event);

      return;
    }

    event.status = status;
    event.answeredAt = new Date();

    if (status === 'missed') {
      // A missed episode goes back in line, so a series that had run out picks up again.
      await this.reactivatePlan(event);

      return;
    }

    if (event.season === null) {
      await this.planner.markLibrary(event.userId, event.itemId, 'finished', ['unwatched', 'in-progress']);
    } else {
      await this.planner.markLibrary(event.userId, event.itemId, 'in-progress', ['unwatched']);
    }
  }

  private reopen(event: WatchEventEntity): void {
    event.status = 'planned';
    event.answeredAt = null;
    event.promptedAt = null;
  }

  private async reactivatePlan(event: WatchEventEntity): Promise<void> {
    if (event.planId) {
      await this.plans.update({ id: event.planId, status: 'done' }, { status: 'active' });
    }
  }

  private checkLength(startsAt: number, endsAt: number): void {
    if (endsAt <= startsAt) {
      throw new ValidationFailedException({ endsAt: 'It has to end after it starts.' });
    }

    if (endsAt - startsAt > MAX_EVENT_MINUTES * MINUTE_MS) {
      throw new ValidationFailedException({ endsAt: 'Keep one sitting to 12 hours or less.' });
    }
  }

  private async seriesView(userId: string, id: string): Promise<SeriesPlanView> {
    const view = (await this.seriesList(userId)).find((plan) => plan.id === id);

    if (!view) {
      throw new NotFoundException('That series');
    }

    return view;
  }

  private async find(userId: string, id: string, withItem = false): Promise<WatchEventEntity> {
    const event = await this.events.findOne({ where: { id, userId }, relations: withItem ? { item: true } : {} });

    if (!event) {
      throw new NotFoundException('That watch');
    }

    return event;
  }

  private async findPlan(userId: string, id: string): Promise<SeriesPlanEntity> {
    const plan = await this.plans.findOne({ where: { id, userId } });

    if (!plan) {
      throw new NotFoundException('That series');
    }

    return plan;
  }
}
