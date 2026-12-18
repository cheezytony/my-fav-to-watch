import { type MediaItemView, toMediaItemView } from '../media/media-item.js';
import { type PublicUserView, toPublicUserView } from '../users/user.view.js';
import type { PlaylistEntity, Visibility } from './playlist.entity.js';

export type PlaylistView = {
  id: string;
  title: string;
  description: string;
  visibility: Visibility;
  owner: PublicUserView;
  members: PublicUserView[];
  items: MediaItemView[];
  /** Only members see the code; anyone else gets an empty string. */
  inviteCode: string;
  palette: [string, string];
  groupId: string | null;
  updatedAt: string;
};

export type PlaylistSummaryView = Pick<PlaylistView, 'id' | 'title' | 'palette' | 'visibility'>;

export const palettePair = (values: string[]): [string, string] => [values[0] ?? '#FF4D2E', values[1] ?? '#FFC21A'];

/** Needs the playlist loaded with owner, members.user and items.item. */
export const toPlaylistView = (row: PlaylistEntity, viewerId: string | null): PlaylistView => {
  if (!row.owner || !row.members || !row.items) {
    throw new Error(`Playlist ${row.id} was loaded without its people or items`);
  }

  const members = row.members.flatMap((member) => (member.user ? [member.user] : []));
  const isMember = viewerId !== null && row.members.some((member) => member.userId === viewerId);

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    visibility: row.visibility,
    owner: toPublicUserView(row.owner),
    members: members.map(toPublicUserView),
    items: [...row.items]
      .sort((a, b) => a.position - b.position)
      .flatMap((entry) => (entry.item ? [toMediaItemView(entry.item)] : [])),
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
