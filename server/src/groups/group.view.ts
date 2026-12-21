import type { Visibility } from '../playlists/playlist.entity.js';
import { editorIdsOf, palettePair, type PlaylistSummaryView } from '../playlists/playlist.view.js';
import { type PublicUserView, toPublicUserView } from '../users/user.view.js';
import type { GroupEntity } from './group.entity.js';

export type GroupView = {
  id: string;
  name: string;
  description: string;
  visibility: Visibility;
  owner: PublicUserView;
  members: PublicUserView[];
  /** Members who may rename the group and start playlists in it. The owner is always one. */
  editorIds: string[];
  /** Whether the viewer is one of the editors. */
  canEdit: boolean;
  playlists: PlaylistSummaryView[];
  /** Only members see the code; anyone else gets an empty string. */
  inviteCode: string;
  palette: [string, string];
  createdAt: string;
};

/** Needs the group loaded with owner and members.user. */
export const toGroupView = (row: GroupEntity, playlists: PlaylistSummaryView[], viewerId: string | null): GroupView => {
  if (!row.owner || !row.members) {
    throw new Error(`Group ${row.id} was loaded without its people`);
  }

  const isMember = viewerId !== null && row.members.some((member) => member.userId === viewerId);
  const editorIds = editorIdsOf(row.members, row.ownerId);

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    visibility: row.visibility,
    owner: toPublicUserView(row.owner),
    members: row.members.flatMap((member) => (member.user ? [toPublicUserView(member.user)] : [])),
    editorIds,
    canEdit: viewerId !== null && editorIds.includes(viewerId),
    playlists,
    inviteCode: isMember ? row.inviteCode : '',
    palette: palettePair(row.palette),
    createdAt: row.createdAt.toISOString(),
  };
};
