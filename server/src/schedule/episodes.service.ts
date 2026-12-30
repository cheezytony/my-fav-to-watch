import { Injectable } from '@nestjs/common';
import { NotFoundException, ValidationFailedException } from '../common/errors/app-exceptions.js';
import { TmdbClient } from '../catalog/providers/tmdb.client.js';
import type { TmdbShowDetails } from '../catalog/providers/tmdb.types.js';

/** Used when TMDB gives an episode no length and the show no usual length either. */
export const FALLBACK_EPISODE_MINUTES = 45;

export type EpisodeInfo = { season: number; episode: number; title: string; minutes: number; airDate: string | null };

export type SeasonInfo = { season: number; name: string; episodeCount: number };

/** Where in a show: season and episode, both counted from 1. */
export type EpisodePosition = { season: number; episode: number };

export const episodeKey = (season: number, episode: number): string => `${season}x${episode}`;

const compare = (a: EpisodePosition, b: EpisodePosition): number => a.season - b.season || a.episode - b.episode;

/** tmt_95396 → 95396. Every show in the catalog comes from TMDB. */
export const tmdbShowId = (itemId: string): number => {
  const match = /^tmt_(\d+)$/.exec(itemId);

  if (!match) {
    throw new ValidationFailedException({ itemId: 'Only shows have episodes.' });
  }

  return Number(match[1]);
};

/** True once an episode has aired, going by the day in UTC. An episode with no date hasn't. */
const hasAired = (airDate: string | null, today: string): boolean => airDate !== null && airDate <= today;

/** A show's seasons and episodes from TMDB, read a season at a time and cached for a day. */
@Injectable()
export class EpisodesService {
  constructor(private readonly tmdb: TmdbClient) {}

  /** Seasons with episodes, specials (season 0) left out. */
  async seasons(itemId: string): Promise<SeasonInfo[]> {
    const show = await this.show(itemId);

    return (show.seasons ?? [])
      .filter((season) => (season.season_number ?? 0) > 0 && (season.episode_count ?? 0) > 0)
      .map((season) => ({
        season: season.season_number as number,
        name: season.name?.trim() || `Season ${season.season_number}`,
        episodeCount: season.episode_count as number,
      }))
      .sort((a, b) => a.season - b.season);
  }

  /** Every episode of one season, aired or not, in order. */
  async season(itemId: string, season: number): Promise<EpisodeInfo[]> {
    const id = tmdbShowId(itemId);
    const [show, data] = await Promise.all([this.show(itemId), this.tmdb.season(id, season)]);
    const usual = show.episode_run_time?.find((minutes) => minutes > 0) ?? FALLBACK_EPISODE_MINUTES;

    return (data.episodes ?? [])
      .filter((entry) => typeof entry.episode_number === 'number' && entry.episode_number > 0)
      .map((entry) => ({
        season,
        episode: entry.episode_number as number,
        title: entry.name?.trim().slice(0, 200) || `Episode ${entry.episode_number}`,
        minutes: entry.runtime && entry.runtime > 0 ? Math.min(entry.runtime, 600) : usual,
        airDate: entry.air_date || null,
      }))
      .sort((a, b) => a.episode - b.episode);
  }

  /** One episode, or a 404 when the show has no such episode. */
  async episode(itemId: string, { season, episode }: EpisodePosition): Promise<EpisodeInfo> {
    const found = (await this.season(itemId, season)).find((entry) => entry.episode === episode);

    if (!found) {
      throw new NotFoundException('That episode');
    }

    return found;
  }

  /**
   * Aired episodes from `from` on, in order, leaving out the ones in `skip`, until `count` are found.
   * Seasons are read one at a time, so a long show costs only the seasons it needs. finished says
   * the show has no episode at all past the ones given, aired or not, so a plan for it is done.
   */
  async upcoming(
    itemId: string,
    from: EpisodePosition,
    count: number,
    skip: Set<string>,
    today = new Date().toISOString().slice(0, 10),
  ): Promise<{ episodes: EpisodeInfo[]; finished: boolean }> {
    const seasons = (await this.seasons(itemId)).filter((entry) => entry.season >= from.season);
    const episodes: EpisodeInfo[] = [];

    for (const { season } of seasons) {
      for (const entry of await this.season(itemId, season)) {
        if (compare(entry, from) < 0 || skip.has(episodeKey(entry.season, entry.episode))) {
          continue;
        }

        if (!hasAired(entry.airDate, today)) {
          return { episodes, finished: false };
        }

        episodes.push(entry);

        if (episodes.length >= count) {
          return { episodes, finished: false };
        }
      }
    }

    return { episodes, finished: true };
  }

  private show(itemId: string): Promise<TmdbShowDetails> {
    return this.tmdb.titleDetails<TmdbShowDetails>('tv', tmdbShowId(itemId));
  }
}

/** "2h 16m" → 136, "45m" → 45: the runtime the catalog saved with a film. */
export const minutesFromDetail = (detail: string): number | null => {
  const hours = /(\d+)\s*h/.exec(detail);
  const minutes = /(\d+)\s*m(?!o)/.exec(detail);
  const total = (hours ? Number(hours[1]) * 60 : 0) + (minutes ? Number(minutes[1]) : 0);

  return total > 0 ? total : null;
};
