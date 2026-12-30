import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { type DataSource, type EntityManager, In, type Repository } from 'typeorm';
import { ConflictException, ForbiddenException, NotFoundException } from '../common/errors/app-exceptions.js';
import { type Page, type PageMeta, pageMeta } from '../common/pagination/pagination.js';
import { GroupMemberEntity } from '../groups/group-member.entity.js';
import { GroupEntity } from '../groups/group.entity.js';
import { InviteCodesService } from '../invites/invite-codes.service.js';
import { pickPalette } from '../media/cover-style.js';
import { LibraryEntryEntity } from '../library/library-entry.entity.js';
import { MediaItemsService } from '../media/media-items.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { UpdatesService } from '../subscriptions/updates.service.js';
import type { CreatePlaylistDto, UpdatePlaylistDto } from './dto/playlist.dto.js';
import { PlaylistItemEntity } from './playlist-item.entity.js';
import { PlaylistMemberEntity } from './playlist-member.entity.js';
import { PlaylistEntity } from './playlist.entity.js';
import { type PlaylistView, toPlaylistView } from './playlist.view.js';

const FULL = { owner: true, members: { user: true }, items: { item: true } } as const;

@Injectable()
export class PlaylistsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(PlaylistEntity) private readonly playlists: Repository<PlaylistEntity>,
    @InjectRepository(PlaylistMemberEntity) private readonly members: Repository<PlaylistMemberEntity>,
    @InjectRepository(PlaylistItemEntity) private readonly items: Repository<PlaylistItemEntity>,
    @InjectRepository(LibraryEntryEntity) private readonly libraryEntries: Repository<LibraryEntryEntity>,
    private readonly media: MediaItemsService,
    private readonly codes: InviteCodesService,
    private readonly notifications: NotificationsService,
    private readonly updates: UpdatesService,
  ) {}

  /** Playlists the person belongs to, most recently changed first. */
  async list(userId: string, page: Page): Promise<{ items: PlaylistView[]; meta: PageMeta }> {
    const [ids, total] = await this.playlists
      .createQueryBuilder('playlist')
      .select(['playlist.id', 'playlist.updatedAt'])
      .innerJoin('playlist.members', 'member', 'member.user_id = :userId', { userId })
      .orderBy('playlist.updatedAt', 'DESC')
      .skip(page.skip)
      .take(page.pageSize)
      .getManyAndCount();

    return {
      items: await this.loadMany(
        ids.map((row) => row.id),
        userId,
      ),
      meta: pageMeta(page, total),
    };
  }

  /** A person's public playlists, for their profile. */
  async listPublicOwnedBy(ownerId: string, viewerId: string | null): Promise<PlaylistView[]> {
    const rows = await this.playlists.find({
      select: { id: true },
      where: { ownerId, visibility: 'public' },
      order: { updatedAt: 'DESC' },
      take: 50,
    });

    return this.loadMany(
      rows.map((row) => row.id),
      viewerId,
    );
  }

  async get(id: string, viewerId: string | null): Promise<PlaylistView> {
    const playlist = await this.findFull(id);

    if (playlist.visibility === 'private' && !this.isMember(playlist, viewerId)) {
      throw new ForbiddenException('This playlist is private. Ask for an invite code.');
    }

    return toPlaylistView(playlist, viewerId, await this.myRatings(viewerId, [playlist]));
  }

  async create(userId: string, input: CreatePlaylistDto): Promise<PlaylistView> {
    const groupId = input.groupId || null;

    if (groupId) {
      await this.requireGroupEditor(groupId, userId);
    }

    const id = await this.dataSource.transaction(async (manager) => {
      const playlist = await manager.getRepository(PlaylistEntity).save(
        manager.getRepository(PlaylistEntity).create({
          title: input.title,
          description: input.description ?? '',
          visibility: input.visibility ?? 'private',
          ownerId: userId,
          inviteCode: await this.codes.unused(manager),
          palette: pickPalette(input.title),
          groupId,
        }),
      );

      await manager.getRepository(PlaylistMemberEntity).insert({ playlistId: playlist.id, userId, canEdit: true });

      return playlist.id;
    });

    if (groupId) {
      await this.updates.record([
        { targetType: 'group', targetId: groupId, actorId: userId, kind: 'playlist-added', subjectId: id },
      ]);
    }

    return this.get(id, userId);
  }

  /** Editors can rename it and change its description; only the owner decides who can see it. */
  async update(userId: string, id: string, changes: UpdatePlaylistDto): Promise<PlaylistView> {
    const playlist = await this.findBare(id);

    await this.requireEditor(playlist, userId);

    if (changes.visibility !== undefined && changes.visibility !== playlist.visibility && playlist.ownerId !== userId) {
      throw new ForbiddenException('Only the person who made this playlist can change who sees it.');
    }

    Object.assign(playlist, Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined)));
    await this.playlists.save(playlist);

    return this.get(id, userId);
  }

  /** The owner deletes the playlist; anyone else leaves it. */
  async remove(userId: string, id: string): Promise<{ id: string }> {
    const playlist = await this.findBare(id);

    await this.requireMember(id, userId);

    if (playlist.ownerId === userId) {
      await this.playlists.softRemove(playlist);
    } else {
      await this.members.delete({ playlistId: id, userId });
    }

    return { id };
  }

  /**
   * Brings back a playlist its owner deleted, with its titles and members: the undo of a delete.
   * Only the owner can, and a playlist that wasn't deleted comes back as it is.
   */
  async restore(userId: string, id: string): Promise<PlaylistView> {
    const playlist = await this.playlists.findOne({ where: { id }, withDeleted: true });

    if (!playlist) {
      throw new NotFoundException('That playlist');
    }

    if (playlist.ownerId !== userId) {
      throw new ForbiddenException('Only the person who made this playlist can bring it back.');
    }

    if (playlist.deletedAt) {
      await this.playlists.restore({ id });
    }

    return this.get(id, userId);
  }

  /** Adds known titles that aren't there yet, ranked after the ones already in it. */
  async addItems(userId: string, id: string, itemIds: string[]): Promise<PlaylistView> {
    const playlist = await this.findBare(id);

    await this.requireEditor(playlist, userId);

    const known = await this.media.knownIds([...new Set(itemIds)]);

    if (known.length === 0) {
      throw new NotFoundException('Those titles', 'UNKNOWN_TITLE');
    }

    const added = await this.dataSource.transaction(async (manager) => {
      await this.lock(manager, id);

      const repository = manager.getRepository(PlaylistItemEntity);
      const present = await repository.find({ select: { itemId: true, position: true }, where: { playlistId: id } });
      const have = new Set(present.map((row) => row.itemId));
      const fresh = known.filter((itemId) => !have.has(itemId));
      const start = present.reduce((highest, row) => Math.max(highest, row.position), 0) + 1;

      if (fresh.length > 0) {
        await repository.insert(
          fresh.map((itemId, index) => ({ playlistId: id, itemId, position: start + index, addedById: userId })),
        );
        await this.touch(manager, id);
      }

      return fresh;
    });

    await this.recordItems(playlist, userId, 'titles-added', added);

    return this.get(id, userId);
  }

  /** Removes a title and closes the gap, so the ranks stay #1, #2, #3. */
  async removeItem(userId: string, id: string, itemId: string): Promise<PlaylistView> {
    return this.removeItems(userId, id, [itemId]);
  }

  /** Removes several titles at once and closes the gaps. Titles not in the playlist are skipped. */
  async removeItems(userId: string, id: string, itemIds: string[]): Promise<PlaylistView> {
    const playlist = await this.findBare(id);

    await this.requireEditor(playlist, userId);

    const removed = await this.dataSource.transaction(async (manager) => {
      await this.lock(manager, id);

      const repository = manager.getRepository(PlaylistItemEntity);
      const present = await repository.find({
        select: { itemId: true },
        where: { playlistId: id, itemId: In([...new Set(itemIds)]) },
      });

      if (present.length > 0) {
        await repository.delete({ playlistId: id, itemId: In(present.map((row) => row.itemId)) });
        await this.rank(manager, id);
        await this.touch(manager, id);
      }

      return present.map((row) => row.itemId);
    });

    await this.recordItems(playlist, userId, 'titles-removed', removed);

    return this.get(id, userId);
  }

  /** Tells the playlist's subscribers, and its group's, about titles going in or out. */
  private async recordItems(
    playlist: PlaylistEntity,
    userId: string,
    kind: 'titles-added' | 'titles-removed',
    itemIds: string[],
  ): Promise<void> {
    await this.updates.record(
      itemIds.map((itemId) => ({
        targetType: 'playlist' as const,
        targetId: playlist.id,
        groupId: playlist.groupId,
        actorId: userId,
        kind,
        itemId,
      })),
    );
  }

  /** Ranks every title in the order given. The list has to hold each title in the playlist once. */
  async reorderItems(userId: string, id: string, itemIds: string[]): Promise<PlaylistView> {
    await this.requireEditor(await this.findBare(id), userId);

    await this.dataSource.transaction(async (manager) => {
      await this.lock(manager, id);

      const present = await manager
        .getRepository(PlaylistItemEntity)
        .find({ select: { itemId: true }, where: { playlistId: id } });
      const have = new Set(present.map((row) => row.itemId));
      const given = new Set(itemIds);

      if (given.size !== itemIds.length || given.size !== have.size || itemIds.some((itemId) => !have.has(itemId))) {
        throw new ConflictException(
          'PLAYLIST_CHANGED',
          'The playlist changed while you were ordering it. Refresh and try again.',
        );
      }

      await manager.query(
        `UPDATE "playlist_items" AS "target"
         SET "position" = "wanted"."rank", "updated_at" = now()
         FROM unnest($2::varchar[]) WITH ORDINALITY AS "wanted"("item_id", "rank")
         WHERE "target"."playlist_id" = $1 AND "target"."item_id" = "wanted"."item_id"`,
        [id, itemIds],
      );
      await this.touch(manager, id);
    });

    return this.get(id, userId);
  }

  /** The owner lets a member edit the playlist, or takes that away. The member hears about it when they get it. */
  async setEditor(userId: string, id: string, memberId: string, canEdit: boolean): Promise<PlaylistView> {
    const playlist = await this.findBare(id);

    if (playlist.ownerId !== userId) {
      throw new ForbiddenException('Only the person who made this playlist can choose who edits it.');
    }

    if (memberId === playlist.ownerId) {
      throw new ConflictException('OWNER_ALWAYS_EDITS', 'You made this playlist, so you can always edit it.');
    }

    await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(PlaylistMemberEntity);
      const member = await repository.findOne({ where: { playlistId: id, userId: memberId } });

      if (!member) {
        throw new NotFoundException('That member', 'NOT_A_MEMBER', 'That person isn’t in this playlist any more.');
      }

      if (member.canEdit === canEdit) {
        return;
      }

      await repository.update({ playlistId: id, userId: memberId }, { canEdit });

      if (canEdit) {
        await this.notifications.notify(
          [
            {
              userId: memberId,
              title: `You can edit ${playlist.title}`,
              body: 'Rename it, add titles, take them out and put them in order.',
              link: `/playlist/${id}`,
            },
          ],
          manager,
        );
      }
    });

    return this.get(id, userId);
  }

  async resetCode(userId: string, id: string): Promise<PlaylistView> {
    const playlist = await this.findBare(id);

    if (playlist.ownerId !== userId) {
      throw new ForbiddenException('Only the person who made this playlist can reset its code.');
    }

    playlist.inviteCode = await this.codes.unused();
    await this.playlists.save(playlist);

    return this.get(id, userId);
  }

  private async loadMany(ids: string[], viewerId: string | null): Promise<PlaylistView[]> {
    if (ids.length === 0) {
      return [];
    }

    const rows = await this.playlists.find({ where: { id: In(ids) }, relations: FULL });
    const byId = new Map(rows.map((row) => [row.id, row]));
    const ratings = await this.myRatings(viewerId, rows);

    return ids.flatMap((id) => {
      const row = byId.get(id);

      return row ? [toPlaylistView(row, viewerId, ratings)] : [];
    });
  }

  /** The viewer's library ratings for the titles in these playlists, by item id. Unrated titles are left out. */
  private async myRatings(viewerId: string | null, playlists: PlaylistEntity[]): Promise<Map<string, number>> {
    const itemIds = [...new Set(playlists.flatMap((playlist) => (playlist.items ?? []).map((entry) => entry.itemId)))];

    if (!viewerId || itemIds.length === 0) {
      return new Map();
    }

    const rated = await this.libraryEntries.find({
      select: { itemId: true, rating: true },
      where: { userId: viewerId, itemId: In(itemIds) },
    });

    return new Map(rated.filter((entry) => entry.rating > 0).map((entry) => [entry.itemId, entry.rating]));
  }

  private async findFull(id: string): Promise<PlaylistEntity> {
    const playlist = await this.playlists.findOne({ where: { id }, relations: FULL });

    if (!playlist) {
      throw new NotFoundException('That playlist');
    }

    return playlist;
  }

  private async findBare(id: string): Promise<PlaylistEntity> {
    const playlist = await this.playlists.findOne({ where: { id } });

    if (!playlist) {
      throw new NotFoundException('That playlist');
    }

    return playlist;
  }

  private isMember(playlist: PlaylistEntity, viewerId: string | null): boolean {
    return viewerId !== null && (playlist.members ?? []).some((member) => member.userId === viewerId);
  }

  private async requireMember(playlistId: string, userId: string): Promise<void> {
    if (!(await this.members.exists({ where: { playlistId, userId } }))) {
      throw new ForbiddenException('Join with an invite code first.');
    }
  }

  /** The owner, or a member the owner lets edit. */
  private async requireEditor(playlist: PlaylistEntity, userId: string): Promise<void> {
    if (playlist.ownerId === userId) {
      return;
    }

    const member = await this.members.findOne({ where: { playlistId: playlist.id, userId } });

    if (!member) {
      throw new ForbiddenException('Join with an invite code first.');
    }

    if (!member.canEdit) {
      throw new ForbiddenException('Ask the person who made this playlist to let you edit it.');
    }
  }

  /** Starting a playlist in a group is a change to the group, so it takes a group editor. */
  private async requireGroupEditor(groupId: string, userId: string): Promise<void> {
    const manager = this.dataSource.manager;
    const group = await manager.getRepository(GroupEntity).findOne({ where: { id: groupId } });

    if (!group) {
      throw new NotFoundException('That group');
    }

    if (group.ownerId === userId) {
      return;
    }

    const member = await manager.getRepository(GroupMemberEntity).findOne({ where: { groupId, userId } });

    if (!member) {
      throw new ForbiddenException('Join that group with an invite code first.');
    }

    if (!member.canEdit) {
      throw new ForbiddenException('Ask the person who made this group to let you add playlists to it.');
    }
  }

  /** Locks the playlist row, so two people changing its titles at once can't give two titles one rank. */
  private async lock(manager: EntityManager, id: string): Promise<void> {
    await manager.getRepository(PlaylistEntity).findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  /** Renumbers the titles from 1 in their current order, closing any gaps. */
  private async rank(manager: EntityManager, id: string): Promise<void> {
    await manager.query(
      `UPDATE "playlist_items" AS "target"
       SET "position" = "ranked"."rank"
       FROM (
         SELECT "item_id", row_number() OVER (ORDER BY "position", "item_id") AS "rank"
         FROM "playlist_items" WHERE "playlist_id" = $1
       ) AS "ranked"
       WHERE "target"."playlist_id" = $1 AND "target"."item_id" = "ranked"."item_id" AND "target"."position" <> "ranked"."rank"`,
      [id],
    );
  }

  /** A change to the items counts as a change to the playlist, so it moves to the top of lists. */
  private async touch(manager: EntityManager, id: string): Promise<void> {
    await manager.getRepository(PlaylistEntity).update({ id }, { updatedAt: new Date() });
  }
}
