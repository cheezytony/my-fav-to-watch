import { type MediaItemView, toMediaItemView } from '../media/media-item.js';
import { type PublicUserView, toPublicUserView } from '../users/user.view.js';
import type { PlaylistEntity, Visibility } from './playlist.entity.js';

/** Facts about one title in a playlist that its media item doesn't hold, for sorting and filtering. */
export type PlaylistItemDetails = {
  /** When it went into the playlist. */
  addedAt: string;
  /** The viewer's own rating from their library, 0 when they haven't rated it or aren't signed in. */
  myRating: number;
};

export type PlaylistView = {
  id: string;
  title: string;
  description: string;
  visibility: Visibility;
  owner: PublicUserView;
  members: PublicUserView[];
  /** Members who may rename the playlist and change its titles. The owner is always one. */
  editorIds: string[];
  /** Whether the viewer is one of the editors. */
  canEdit: boolean;
  items: MediaItemView[];
  /** Keyed by item id, one for every title in items. */
  itemDetails: Record<string, PlaylistItemDetails>;
  /** Only members see the code; anyone else gets an empty string. */
  inviteCode: string;
  palette: [string, string];
  groupId: string | null;
  updatedAt: string;
};

export type PlaylistSummaryView = Pick<PlaylistView, 'id' | 'title' | 'palette' | 'visibility'>;

/** The owner first, then every member the owner lets edit. */
export const editorIdsOf = (members: { userId: string; canEdit: boolean }[], ownerId: string): string[] => [
  ownerId,
  ...members.filter((member) => member.canEdit && member.userId !== ownerId).map((member) => member.userId),
];

export const palettePair = (values: string[]): [string, string] => [values[0] ?? '#FF4D2E', values[1] ?? '#FFC21A'];

/**
 * Needs the playlist loaded with owner, members.user and items.item. myRatings holds the viewer's
 * library ratings by item id.
 */
export const toPlaylistView = (
  row: PlaylistEntity,
  viewerId: string | null,
  myRatings: ReadonlyMap<string, number> = new Map(),
): PlaylistView => {
  if (!row.owner || !row.members || !row.items) {
    throw new Error(`Playlist ${row.id} was loaded without its people or items`);
  }

  const members = row.members.flatMap((member) => (member.user ? [member.user] : []));
  const isMember = viewerId !== null && row.members.some((member) => member.userId === viewerId);
  const editorIds = editorIdsOf(row.members, row.ownerId);
  const ranked = [...row.items].sort((a, b) => a.position - b.position).filter((entry) => entry.item);

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    visibility: row.visibility,
    owner: toPublicUserView(row.owner),
    members: members.map(toPublicUserView),
    editorIds,
    canEdit: viewerId !== null && editorIds.includes(viewerId),
    items: ranked.flatMap((entry) => (entry.item ? [toMediaItemView(entry.item)] : [])),
    itemDetails: Object.fromEntries(
      ranked.map((entry) => [
        entry.itemId,
        { addedAt: entry.createdAt.toISOString(), myRating: myRatings.get(entry.itemId) ?? 0 },
      ]),
    ),
    inviteCode: isMember ? row.inviteCode : '',
    palette: palettePair(row.palette),
    groupId: row.groupId,
    updatedAt: row.updatedAt.toISOString(),
  };
};

export const toPlaylistSummary = (row: PlaylistEntity): PlaylistSummaryView => ({
  id: row.id,
  title: row.title,
  palette: palettePair(row.palette),
  visibility: row.visibility,
});
