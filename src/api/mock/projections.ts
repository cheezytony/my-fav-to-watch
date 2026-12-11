import type { Group, LibraryEntry, MediaItem, Playlist, PublicUser, User } from '@/types';
import type { DbState, EntryRecord, GroupRecord, PlaylistRecord } from './db';
import { notFound } from './http';

export const toPublicUser = (user: User): PublicUser => ({
  id: user.id,
  handle: user.handle,
  name: user.name,
  bio: user.bio,
  avatarPalette: user.avatarPalette,
  favoriteGenres: user.favoriteGenres,
});

export const findUser = (db: DbState, id: string): User => {
  const user = db.users.find((candidate) => candidate.id === id);

  if (!user) {
    throw notFound('That person');
  }

  return user;
};

export const findItem = (db: DbState, id: string): MediaItem => {
  const item = db.catalog.find((candidate) => candidate.id === id);

  if (!item) {
    throw notFound('That title');
  }

  return item;
};

export const toEntry = (db: DbState, record: EntryRecord): LibraryEntry => ({
  id: record.id,
  userId: record.userId,
  item: findItem(db, record.itemId),
  status: record.status,
  rating: record.rating,
  note: record.note,
  isPublic: record.isPublic,
  addedAt: record.addedAt,
});

export const toPlaylist = (db: DbState, record: PlaylistRecord, viewerId: string | null): Playlist => {
  const isMember = viewerId !== null && record.memberIds.includes(viewerId);

  return {
    id: record.id,
    title: record.title,
    description: record.description,
    visibility: record.visibility,
    owner: toPublicUser(findUser(db, record.ownerId)),
    members: record.memberIds.map((id) => toPublicUser(findUser(db, id))),
    items: record.itemIds.map((id) => findItem(db, id)),
    // Only members see the invite code, so a public link never leaks it.
    inviteCode: isMember ? record.inviteCode : '',
    palette: record.palette,
    groupId: record.groupId,
    updatedAt: record.updatedAt,
  };
};

export const toGroup = (db: DbState, record: GroupRecord, viewerId: string | null): Group => {
  const isMember = viewerId !== null && record.memberIds.includes(viewerId);

  return {
    id: record.id,
    name: record.name,
    description: record.description,
    visibility: record.visibility,
    owner: toPublicUser(findUser(db, record.ownerId)),
    members: record.memberIds.map((id) => toPublicUser(findUser(db, id))),
    playlists: db.playlists
      .filter((playlist) => playlist.groupId === record.id && (playlist.visibility === 'public' || isMember))
      .map((playlist) => ({ id: playlist.id, title: playlist.title, palette: playlist.palette, visibility: playlist.visibility })),
    inviteCode: isMember ? record.inviteCode : '',
    palette: record.palette,
    createdAt: record.createdAt,
  };
};
