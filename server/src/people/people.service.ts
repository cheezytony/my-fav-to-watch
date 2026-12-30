import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { NotFoundException } from '../common/errors/app-exceptions.js';
import type { CatalogCategory } from '../catalog/catalog-item.js';
import type { LibraryEntryView } from '../library/library-entry.view.js';
import { LibraryService } from '../library/library.service.js';
import type { PlaylistView } from '../playlists/playlist.view.js';
import { PlaylistsService } from '../playlists/playlists.service.js';
import { UserEntity } from '../users/user.entity.js';
import { type PublicUserView, toPublicUserView } from '../users/user.view.js';

export type PublicProfileView = {
  user: PublicUserView;
  stats: Record<CatalogCategory, number>;
  library: LibraryEntryView[];
  /** Titles they rated or wrote a note on, most recently changed first. */
  reviews: LibraryEntryView[];
  playlists: PlaylistView[];
  isPrivate: boolean;
};

const PEOPLE_LIMIT = 50;

/** What a private profile shows in place of its counts. */
const EMPTY_STATS: Record<CatalogCategory, number> = { movie: 0, show: 0, anime: 0, album: 0, track: 0 };

@Injectable()
export class PeopleService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly library: LibraryService,
    private readonly playlists: PlaylistsService,
  ) {}

  async profile(handle: string, viewerId: string | null): Promise<PublicProfileView> {
    const user = await this.dataSource.getRepository(UserEntity).findOne({ where: { handle: handle.toLowerCase() } });

    if (!user) {
      throw new NotFoundException('That profile');
    }

    const isSelf = viewerId === user.id;
    const isPrivate = !user.isProfilePublic && !isSelf;
    const [library, stats, reviews]: [LibraryEntryView[], Record<CatalogCategory, number>, LibraryEntryView[]] =
      isPrivate
        ? [[], { ...EMPTY_STATS }, []]
        : await Promise.all([
            this.library.listForProfile(user.id, isSelf),
            this.library.kindCounts(user.id, isSelf),
            this.library.reviewsForProfile(user.id, isSelf),
          ]);

    return {
      user: toPublicUserView(user),
      stats,
      library,
      reviews,
      playlists: isPrivate ? [] : await this.playlists.listPublicOwnedBy(user.id, viewerId),
      isPrivate,
    };
  }

  /** People with public profiles, the viewer's friends first. */
  async list(viewerId: string): Promise<PublicUserView[]> {
    const rows = await this.dataSource
      .getRepository(UserEntity)
      .createQueryBuilder('user')
      .addSelect(
        `EXISTS (
          SELECT 1 FROM playlist_members mine
          JOIN playlist_members theirs ON theirs.playlist_id = mine.playlist_id
          JOIN playlists p ON p.id = mine.playlist_id AND p.deleted_at IS NULL
          WHERE mine.user_id = :viewerId AND theirs.user_id = "user"."id"
        ) OR EXISTS (
          SELECT 1 FROM group_members mine
          JOIN group_members theirs ON theirs.group_id = mine.group_id
          JOIN groups g ON g.id = mine.group_id AND g.deleted_at IS NULL
          WHERE mine.user_id = :viewerId AND theirs.user_id = "user"."id"
        ) OR EXISTS (
          SELECT 1 FROM friendships f
          WHERE f.user_id = :viewerId AND f.friend_id = "user"."id" AND f.deleted_at IS NULL
        )`,
        'in_circle',
      )
      .where('user.isProfilePublic = true')
      .andWhere('user.id <> :viewerId', { viewerId })
      .orderBy('in_circle', 'DESC')
      .addOrderBy('user.createdAt', 'DESC')
      .limit(PEOPLE_LIMIT)
      .getMany();

    return rows.map(toPublicUserView);
  }
}
