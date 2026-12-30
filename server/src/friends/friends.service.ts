import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { type DataSource, In } from 'typeorm';
import { UserEntity } from '../users/user.entity.js';
import { type PublicUserView, toPublicUserView } from '../users/user.view.js';

/**
 * Friends are the people someone shares a playlist or a group with, and the people who accepted
 * their friend invite (or whose friend invite they accepted). Leaving or deleting the playlist or
 * group ends a friendship made that way; one made by a friend invite stays.
 */
export const FRIEND_IDS_SQL = `
  SELECT theirs.user_id AS id
  FROM playlist_members mine
  JOIN playlist_members theirs ON theirs.playlist_id = mine.playlist_id
  JOIN playlists p ON p.id = mine.playlist_id AND p.deleted_at IS NULL
  WHERE mine.user_id = $1 AND theirs.user_id <> $1
  UNION
  SELECT theirs.user_id AS id
  FROM group_members mine
  JOIN group_members theirs ON theirs.group_id = mine.group_id
  JOIN groups g ON g.id = mine.group_id AND g.deleted_at IS NULL
  WHERE mine.user_id = $1 AND theirs.user_id <> $1
  UNION
  SELECT f.friend_id AS id
  FROM friendships f
  WHERE f.user_id = $1 AND f.deleted_at IS NULL
`;

@Injectable()
export class FriendsService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /** The ids of someone's friends. */
  async ids(userId: string): Promise<string[]> {
    const rows: { id: string }[] = await this.dataSource.query(FRIEND_IDS_SQL, [userId]);

    return rows.map((row) => row.id);
  }

  /** Someone's friends, A to Z by name. */
  async list(userId: string): Promise<PublicUserView[]> {
    const ids = await this.ids(userId);

    if (ids.length === 0) {
      return [];
    }

    const users = await this.dataSource.getRepository(UserEntity).find({ where: { id: In(ids) } });

    return users
      .sort(
        (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.handle.localeCompare(b.handle),
      )
      .map(toPublicUserView);
  }
}
