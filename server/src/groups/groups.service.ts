import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { type DataSource, In, IsNull, type Repository } from 'typeorm';
import { ConflictException, ForbiddenException, NotFoundException } from '../common/errors/app-exceptions.js';
import { type Page, type PageMeta, pageMeta } from '../common/pagination/pagination.js';
import { InviteCodesService } from '../invites/invite-codes.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { pickPalette } from '../media/cover-style.js';
import { PlaylistEntity } from '../playlists/playlist.entity.js';
import { type PlaylistSummaryView, toPlaylistSummary } from '../playlists/playlist.view.js';
import type { CreateGroupDto, RestoreGroupDto, UpdateGroupDto } from './dto/group.dto.js';
import { GroupMemberEntity } from './group-member.entity.js';
import { GroupEntity } from './group.entity.js';
import { type GroupView, toGroupView } from './group.view.js';

const FULL = { owner: true, members: { user: true } } as const;

@Injectable()
export class GroupsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(GroupEntity) private readonly groups: Repository<GroupEntity>,
    @InjectRepository(GroupMemberEntity) private readonly members: Repository<GroupMemberEntity>,
    @InjectRepository(PlaylistEntity) private readonly playlists: Repository<PlaylistEntity>,
    private readonly codes: InviteCodesService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(userId: string, page: Page): Promise<{ items: GroupView[]; meta: PageMeta }> {
    const [ids, total] = await this.groups
      .createQueryBuilder('group')
      .select(['group.id', 'group.createdAt'])
      .innerJoin('group.members', 'member', 'member.user_id = :userId', { userId })
      .orderBy('group.createdAt', 'DESC')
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

  async get(id: string, viewerId: string | null): Promise<GroupView> {
    const group = await this.groups.findOne({ where: { id }, relations: FULL });

    if (!group) {
      throw new NotFoundException('That group');
    }

    const isMember = viewerId !== null && (group.members ?? []).some((member) => member.userId === viewerId);

    if (group.visibility === 'private' && !isMember) {
      throw new ForbiddenException('This group is private. Ask for an invite code.');
    }

    return toGroupView(group, await this.playlistSummaries([id], isMember).then((map) => map.get(id) ?? []), viewerId);
  }

  async create(userId: string, input: CreateGroupDto): Promise<GroupView> {
    const id = await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(GroupEntity);
      const group = await repository.save(
        repository.create({
          name: input.name,
          description: input.description ?? '',
          visibility: input.visibility ?? 'private',
          ownerId: userId,
          inviteCode: await this.codes.unused(manager),
          palette: pickPalette(input.name),
        }),
      );

      await manager.getRepository(GroupMemberEntity).insert({ groupId: group.id, userId, canEdit: true });

      return group.id;
    });

    return this.get(id, userId);
  }

  /** Editors can rename the group and change its description; only the owner decides who can see it. */
  async update(userId: string, id: string, changes: UpdateGroupDto): Promise<GroupView> {
    const group = await this.findBare(id);

    await this.requireEditor(group, userId);

    if (changes.visibility !== undefined && changes.visibility !== group.visibility && group.ownerId !== userId) {
      throw new ForbiddenException('Only the person who made this group can change who sees it.');
    }

    Object.assign(group, Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined)));
    await this.groups.save(group);

    return this.get(id, userId);
  }

  /** The owner lets a member edit the group, or takes that away. The member hears about it when they get it. */
  async setEditor(userId: string, id: string, memberId: string, canEdit: boolean): Promise<GroupView> {
    const group = await this.findBare(id);

    if (group.ownerId !== userId) {
      throw new ForbiddenException('Only the person who made this group can choose who edits it.');
    }

    if (memberId === group.ownerId) {
      throw new ConflictException('OWNER_ALWAYS_EDITS', 'You made this group, so you can always edit it.');
    }

    await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(GroupMemberEntity);
      const member = await repository.findOne({ where: { groupId: id, userId: memberId } });

      if (!member) {
        throw new NotFoundException('That member', 'NOT_A_MEMBER', 'That person isn’t in this group any more.');
      }

      if (member.canEdit === canEdit) {
        return;
      }

      await repository.update({ groupId: id, userId: memberId }, { canEdit });

      if (canEdit) {
        await this.notifications.notify(
          [
            {
              userId: memberId,
              title: `You can edit ${group.name}`,
              body: 'Rename it and start playlists in it.',
              link: `/group/${id}`,
            },
          ],
          manager,
        );
      }
    });

    return this.get(id, userId);
  }

  /** The owner deletes the group, and its playlists stay with their owners; anyone else leaves it. */
  async remove(userId: string, id: string): Promise<{ id: string }> {
    const group = await this.findBare(id);

    if (!(await this.members.exists({ where: { groupId: id, userId } }))) {
      throw new ForbiddenException('Join with an invite code first.');
    }

    if (group.ownerId === userId) {
      await this.dataSource.transaction(async (manager) => {
        await manager.getRepository(PlaylistEntity).update({ groupId: id }, { groupId: null });
        await manager.getRepository(GroupEntity).softRemove(group);
      });
    } else {
      await this.members.delete({ groupId: id, userId });
    }

    return { id };
  }

  /**
   * Brings back a group its owner deleted: the undo of a delete. Deleting took its playlists out of
   * it, so the playlists it held go back in, as long as nobody filed them elsewhere meanwhile and
   * their owners are still in the group.
   */
  async restore(userId: string, id: string, { playlistIds = [] }: RestoreGroupDto): Promise<GroupView> {
    const group = await this.groups.findOne({ where: { id }, withDeleted: true });

    if (!group) {
      throw new NotFoundException('That group');
    }

    if (group.ownerId !== userId) {
      throw new ForbiddenException('Only the person who made this group can bring it back.');
    }

    await this.dataSource.transaction(async (manager) => {
      if (group.deletedAt) {
        await manager.getRepository(GroupEntity).restore({ id });
      }

      const memberIds = (
        await manager.getRepository(GroupMemberEntity).find({ select: { userId: true }, where: { groupId: id } })
      ).map((member) => member.userId);

      if (playlistIds.length > 0 && memberIds.length > 0) {
        await manager
          .getRepository(PlaylistEntity)
          .update({ id: In([...new Set(playlistIds)]), groupId: IsNull(), ownerId: In(memberIds) }, { groupId: id });
      }
    });

    return this.get(id, userId);
  }

  private async findBare(id: string): Promise<GroupEntity> {
    const group = await this.groups.findOne({ where: { id } });

    if (!group) {
      throw new NotFoundException('That group');
    }

    return group;
  }

  /** The owner, or a member the owner lets edit. */
  private async requireEditor(group: GroupEntity, userId: string): Promise<void> {
    if (group.ownerId === userId) {
      return;
    }

    const member = await this.members.findOne({ where: { groupId: group.id, userId } });

    if (!member) {
      throw new ForbiddenException('Join with an invite code first.');
    }

    if (!member.canEdit) {
      throw new ForbiddenException('Ask the person who made this group to let you edit it.');
    }
  }

  private async loadMany(ids: string[], viewerId: string): Promise<GroupView[]> {
    if (ids.length === 0) {
      return [];
    }

    const rows = await this.groups.find({ where: { id: In(ids) }, relations: FULL });
    const byId = new Map(rows.map((row) => [row.id, row]));
    const summaries = await this.playlistSummaries(ids, true);

    return ids.flatMap((id) => {
      const row = byId.get(id);

      return row ? [toGroupView(row, summaries.get(id) ?? [], viewerId)] : [];
    });
  }

  /** A group's playlists: all of them for members, only public ones for anyone else. */
  private async playlistSummaries(
    groupIds: string[],
    includePrivate: boolean,
  ): Promise<Map<string, PlaylistSummaryView[]>> {
    const rows = await this.playlists.find({
      where: { groupId: In(groupIds), ...(includePrivate ? {} : { visibility: 'public' }) },
      order: { updatedAt: 'DESC' },
    });
    const byGroup = new Map<string, PlaylistSummaryView[]>();

    rows.forEach((row) => {
      if (row.groupId) {
        byGroup.set(row.groupId, [...(byGroup.get(row.groupId) ?? []), toPlaylistSummary(row)]);
      }
    });

    return byGroup;
  }
}
