import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { type DataSource, In } from 'typeorm';
import { ConflictException, ForbiddenException, NotFoundException } from '../common/errors/app-exceptions.js';
import { GroupMemberEntity } from '../groups/group-member.entity.js';
import { GroupEntity } from '../groups/group.entity.js';
import { PlaylistMemberEntity } from '../playlists/playlist-member.entity.js';
import { PlaylistEntity } from '../playlists/playlist.entity.js';
import { UserEntity } from '../users/user.entity.js';
import type { TargetType } from './subscription-target.js';
import { SubscriptionEntity } from './subscription.entity.js';
import type { SubscriptionView, UpdateTargetView } from './update-story.view.js';

const pair = (values: string[]): [string, string] => [values[0] ?? '#FF4D2E', values[1] ?? '#FFC21A'];

/** What someone may subscribe to: what they can open. Their own library is not one of them. */
@Injectable()
export class SubscriptionsService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async isSubscribed(userId: string, type: TargetType, id: string): Promise<boolean> {
    return this.dataSource
      .getRepository(SubscriptionEntity)
      .exists({ where: { userId, targetType: type, targetId: id } });
  }

  /** Subscribing twice is fine and keeps the first date, so the feed keeps what came since then. */
  async subscribe(userId: string, type: TargetType, id: string): Promise<void> {
    await this.target(userId, type, id);
    await this.dataSource
      .getRepository(SubscriptionEntity)
      .createQueryBuilder()
      .insert()
      .values({ userId, targetType: type, targetId: id })
      .orIgnore()
      .execute();
  }

  /** Works even when the playlist, group or profile is gone or closed to them now. */
  async unsubscribe(userId: string, type: TargetType, id: string): Promise<void> {
    await this.dataSource.getRepository(SubscriptionEntity).delete({ userId, targetType: type, targetId: id });
  }

  /** What they subscribe to and can still open, newest subscription first. */
  async list(userId: string): Promise<SubscriptionView[]> {
    const rows = await this.dataSource
      .getRepository(SubscriptionEntity)
      .find({ where: { userId }, order: { createdAt: 'DESC' } });
    const ids = (type: TargetType): string[] =>
      rows.filter((row) => row.targetType === type).map((row) => row.targetId);
    const manager = this.dataSource.manager;
    const [playlists, playlistMembers, groups, groupMembers, owners] = await Promise.all([
      manager.getRepository(PlaylistEntity).find({ where: { id: In(ids('playlist')) } }),
      manager.getRepository(PlaylistMemberEntity).find({ where: { userId, playlistId: In(ids('playlist')) } }),
      manager.getRepository(GroupEntity).find({ where: { id: In(ids('group')) } }),
      manager.getRepository(GroupMemberEntity).find({ where: { userId, groupId: In(ids('group')) } }),
      manager.getRepository(UserEntity).find({ where: { id: In(ids('library')), isProfilePublic: true } }),
    ]);
    const inPlaylist = new Set(playlistMembers.map((row) => row.playlistId));
    const inGroup = new Set(groupMembers.map((row) => row.groupId));
    const targets = new Map<string, UpdateTargetView>();

    playlists
      .filter((row) => row.visibility === 'public' || inPlaylist.has(row.id))
      .forEach((row) => targets.set(`playlist:${row.id}`, this.playlistTarget(row)));
    groups
      .filter((row) => row.visibility === 'public' || inGroup.has(row.id))
      .forEach((row) => targets.set(`group:${row.id}`, this.groupTarget(row)));
    owners.forEach((row) => targets.set(`library:${row.id}`, this.libraryTarget(row)));

    return rows.flatMap((row) => {
      const target = targets.get(`${row.targetType}:${row.targetId}`);

      return target ? [{ target, subscribedAt: row.createdAt.toISOString() }] : [];
    });
  }

  /** The target, if they may follow it; otherwise the reason they can't. */
  private async target(userId: string, type: TargetType, id: string): Promise<UpdateTargetView> {
    const manager = this.dataSource.manager;

    if (type === 'playlist') {
      const playlist = await manager.getRepository(PlaylistEntity).findOne({ where: { id } });

      if (!playlist) {
        throw new NotFoundException('That playlist');
      }

      if (
        playlist.visibility === 'private' &&
        !(await manager.getRepository(PlaylistMemberEntity).exists({ where: { playlistId: id, userId } }))
      ) {
        throw new ForbiddenException('This playlist is private. Ask for an invite code.');
      }

      return this.playlistTarget(playlist);
    }

    if (type === 'group') {
      const group = await manager.getRepository(GroupEntity).findOne({ where: { id } });

      if (!group) {
        throw new NotFoundException('That group');
      }

      if (
        group.visibility === 'private' &&
        !(await manager.getRepository(GroupMemberEntity).exists({ where: { groupId: id, userId } }))
      ) {
        throw new ForbiddenException('This group is private. Ask for an invite code.');
      }

      return this.groupTarget(group);
    }

    if (id === userId) {
      throw new ConflictException('OWN_LIBRARY', 'That’s your own library. Subscribe to a friend’s instead.');
    }

    const owner = await manager.getRepository(UserEntity).findOne({ where: { id } });

    if (!owner) {
      throw new NotFoundException('That profile');
    }

    if (!owner.isProfilePublic) {
      throw new ForbiddenException('This profile is private, so its library can’t be followed.');
    }

    return this.libraryTarget(owner);
  }

  private playlistTarget(row: PlaylistEntity): UpdateTargetView {
    return { type: 'playlist', id: row.id, name: row.title, link: `/playlist/${row.id}`, palette: pair(row.palette) };
  }

  private groupTarget(row: GroupEntity): UpdateTargetView {
    return { type: 'group', id: row.id, name: row.name, link: `/group/${row.id}`, palette: pair(row.palette) };
  }

  private libraryTarget(row: UserEntity): UpdateTargetView {
    return {
      type: 'library',
      id: row.id,
      name: row.name,
      handle: row.handle,
      link: `/u/${row.handle}`,
      palette: pair(row.avatarPalette),
    };
  }
}
