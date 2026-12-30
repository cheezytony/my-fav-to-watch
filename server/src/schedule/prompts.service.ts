import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThanOrEqual, type Repository } from 'typeorm';
import { AppLogger } from '../common/logging/app-logger.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PlannerService } from './planner.service.js';
import { MINUTE_MS } from './planning/zoned-time.js';
import { PushService } from './push/push.service.js';
import { WatchEventEntity } from './watch-event.entity.js';

/** How long an ask waits for an answer before the watch is flagged missed. */
export const ANSWER_WINDOW_MS = 24 * 60 * MINUTE_MS;

/** Most events one sweep handles, so a timer call stays short; the next call takes the rest. */
const SWEEP_BATCH = 200;

export type SweepResult = { asked: number; missed: number };

/** The app route a "did you watch it?" ask opens. */
export const eventLink = (id: string): string => `/schedule/event/${id}`;

const describe = (event: WatchEventEntity): { title: string; body: string } => {
  const name = event.item?.title ?? 'it';

  if (event.season !== null && event.episode !== null) {
    const episode = `Season ${event.season}, episode ${event.episode}${event.episodeTitle ? `: ${event.episodeTitle}` : ''}`;

    return {
      title: `Did you watch ${name}?`,
      body: `${episode}. Mark it watched or move it to another time.`,
    };
  }

  return { title: `Did you watch ${name}?`, body: 'Mark it watched or move it to another time.' };
};

/**
 * Asks "did you watch it?" once a watch ends, in the app and by web push, and flags a watch missed
 * when a day passes without an answer. Runs for one person whenever their app asks for prompts, and
 * for everyone when a timer calls the sweep route.
 */
@Injectable()
export class PromptsService {
  constructor(
    @InjectRepository(WatchEventEntity) private readonly events: Repository<WatchEventEntity>,
    private readonly notifications: NotificationsService,
    private readonly push: PushService,
    private readonly planner: PlannerService,
    private readonly logger: AppLogger,
  ) {}

  async sweep(userId?: string, now = Date.now()): Promise<SweepResult> {
    const mine = userId ? { userId } : {};
    const cutoff = new Date(now - ANSWER_WINDOW_MS);

    // A day without an answer: flagged missed, and a missed episode goes back into its series.
    const overdue = await this.events.find({
      where: { ...mine, status: 'planned', endsAt: LessThanOrEqual(cutoff) },
      select: { id: true, userId: true, planId: true },
      take: SWEEP_BATCH,
    });

    if (overdue.length > 0) {
      await this.events.update(
        overdue.map((event) => event.id),
        { status: 'missed', answeredAt: new Date(now) },
      );
    }

    const due = await this.events.find({
      where: { ...mine, status: 'planned', promptedAt: IsNull(), endsAt: LessThanOrEqual(new Date(now)) },
      relations: { item: true },
      order: { endsAt: 'ASC' },
      take: SWEEP_BATCH,
    });

    for (const event of due) {
      // Marked first, so two sweeps at once can't both ask.
      const claimed = await this.events.update({ id: event.id, promptedAt: IsNull() }, { promptedAt: new Date(now) });

      if (!claimed.affected) {
        continue;
      }

      const { title, body } = describe(event);
      const link = eventLink(event.id);

      await this.notifications.notify([{ userId: event.userId, title, body, link }]);
      await this.push.send(event.userId, { title, body, url: link, tag: `watch-${event.id}` });
    }

    const refill = [...new Set(overdue.filter((event) => event.planId).map((event) => event.userId))];

    for (const id of refill) {
      try {
        await this.planner.fill(id);
      } catch (error) {
        this.logger.warn(
          { msg: 'Could not refill after missed episodes', err: (error as Error).message },
          PromptsService.name,
        );
      }
    }

    return { asked: due.length, missed: overdue.length };
  }
}
