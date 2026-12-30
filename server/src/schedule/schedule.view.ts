import { type MediaItemView, toMediaItemView } from '../media/media-item.js';
import type { WeeklySlot } from './planning/fill-slots.js';
import type { PlanStatus, SeriesPlanEntity } from './series-plan.entity.js';
import type { EventStatus, WatchEventEntity } from './watch-event.entity.js';

export type ScheduleSettingsView = {
  timeZone: string;
  slots: WeeklySlot[];
  episodesPerDay: number;
  /** False while the starting watch times are shown and nothing is saved yet. */
  saved: boolean;
};

export type WatchEventView = {
  id: string;
  item: MediaItemView;
  season: number | null;
  episode: number | null;
  episodeTitle: string | null;
  startsAt: string;
  endsAt: string;
  status: EventStatus;
  /** Placed by hand: it stays put. Episodes a series filled in move when times change. */
  pinned: boolean;
  planId: string | null;
  /** It has ended and nobody has said yet whether it was watched. */
  needsAnswer: boolean;
};

export type SeriesPlanView = {
  id: string;
  item: MediaItemView;
  startSeason: number;
  startEpisode: number;
  episodesPerDay: number;
  status: PlanStatus;
  /** The next episode on the calendar, if any. */
  next: { eventId: string; season: number; episode: number; title: string | null; startsAt: string } | null;
  /** Episodes of it on the calendar from now on. */
  upcomingCount: number;
};

/** Needs the event loaded with its item. */
export const toWatchEventView = (row: WatchEventEntity, now = Date.now()): WatchEventView => {
  if (!row.item) {
    throw new Error(`Watch event ${row.id} was loaded without its item`);
  }

  return {
    id: row.id,
    item: toMediaItemView(row.item),
    season: row.season,
    episode: row.episode,
    episodeTitle: row.episodeTitle,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    status: row.status,
    pinned: row.pinned,
    planId: row.planId,
    needsAnswer: row.status === 'planned' && row.endsAt.getTime() <= now,
  };
};

export const toSeriesPlanView = (
  row: SeriesPlanEntity,
  next: WatchEventEntity | null,
  upcomingCount: number,
): SeriesPlanView => {
  if (!row.item) {
    throw new Error(`Series plan ${row.id} was loaded without its item`);
  }

  return {
    id: row.id,
    item: toMediaItemView(row.item),
    startSeason: row.startSeason,
    startEpisode: row.startEpisode,
    episodesPerDay: row.episodesPerDay,
    status: row.status,
    next:
      next && next.season !== null && next.episode !== null
        ? {
            eventId: next.id,
            season: next.season,
            episode: next.episode,
            title: next.episodeTitle,
            startsAt: next.startsAt.toISOString(),
          }
        : null,
    upcomingCount,
  };
};
