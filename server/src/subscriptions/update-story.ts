import type { CatalogKind } from '../catalog/catalog-item.js';
import type { UpdateKind } from './subscription-target.js';

/** What a story's sentence needs to know. */
export type StoryWords = {
  kind: UpdateKind;
  actorName: string;
  targetName: string;
  /** Titles in the story, newest first. */
  titles: { title: string; kind: CatalogKind; rating: number | null }[];
  /** How many titles the story has in all, which can be more than the titles listed. */
  count: number;
  /** For a playlist started in a group: its title. */
  subjectTitle?: string | null;
};

/** Changes by the same person, of the same kind, to the same place, this close together read as one story. */
export const STORY_WINDOW_MS = 3 * 60 * 60_000;

export const firstName = (name: string): string => name.trim().split(/\s+/)[0] || name;

const LISTENED: readonly CatalogKind[] = ['album', 'track'];

/** "Dune", "Dune and Arrival", "Dune and 3 more". */
const titleList = ({ titles, count }: Pick<StoryWords, 'titles' | 'count'>): string => {
  const [first, second] = titles;

  if (!first) {
    return count === 1 ? 'a title' : `${count} titles`;
  }

  if (count === 1) {
    return first.title;
  }

  if (count === 2 && second) {
    return `${first.title} and ${second.title}`;
  }

  return `${first.title} and ${count - 1} more`;
};

const stars = (rating: number): string => `${rating} ${rating === 1 ? 'star' : 'stars'}`;

/** The one sentence a story reads as, in the feed and in a web push. */
export const storyText = (words: StoryWords): string => {
  const who = firstName(words.actorName);
  const what = titleList(words);
  const firstTitle = words.titles[0];

  switch (words.kind) {
    case 'titles-added':
      return `${who} added ${what} to ${words.targetName}`;
    case 'titles-removed':
      return `${who} took ${what} out of ${words.targetName}`;
    case 'joined':
      return `${who} joined ${words.targetName}`;
    case 'playlist-added':
      return `${who} started ${words.subjectTitle ?? 'a playlist'} in ${words.targetName}`;
    case 'added':
      return `${who} added ${what} to their library`;

    case 'started': {
      const listening = firstTitle && LISTENED.includes(firstTitle.kind);

      return `${who} started ${listening ? 'listening to' : 'watching'} ${what}`;
    }

    case 'finished':
      return `${who} finished ${what}`;
    case 'on-repeat':
      return `${who} has ${what} on repeat`;
    case 'rated':
      return words.count === 1 && firstTitle?.rating
        ? `${who} rated ${firstTitle.title} ${stars(firstTitle.rating)}`
        : `${who} rated ${what}`;
  }
};
