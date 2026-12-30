import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { NotFoundException, ValidationFailedException } from '../common/errors/app-exceptions.js';
import { FriendshipEntity } from '../friends/friendship.entity.js';
import { GroupMemberEntity } from '../groups/group-member.entity.js';
import { GroupEntity } from '../groups/group.entity.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { UpdatesService } from '../subscriptions/updates.service.js';
import { PlaylistMemberEntity } from '../playlists/playlist-member.entity.js';
import { PlaylistEntity } from '../playlists/playlist.entity.js';
import { UserEntity } from '../users/user.entity.js';
import { type PublicUserView, toPublicUserView } from '../users/user.view.js';
import { InviteCodesService } from './invite-codes.service.js';
import { INVITE_CODE_PATTERN, normalizeCode } from './invite-code.js';

/**
 * What a code opens. A friend invite has the inviter's id and handle, and alreadyMember is true
 * when the two are friends already.
 */
export type JoinTarget = {
  type: 'playlist' | 'group' | 'friend';
  id: string;
  name: string;
  alreadyMember: boolean;
  handle?: string;
};

/** Someone's own friend invite. */
export type FriendInviteView = { code: string };

type Found =
  | { type: 'playlist'; row: PlaylistEntity; name: string }
  | { type: 'group'; row: GroupEntity; name: string }
  | { type: 'friend'; row: UserEntity; name: string };

const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

@Injectable()
export class InvitesService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
    private readonly codes: InviteCodesService,
    private readonly updates: UpdatesService,
  ) {}

  async resolve(userId: string, code: string): Promise<JoinTarget> {
    const found = await this.find(code);

    this.refuseOwnInvite(found, userId);

    return { ...this.target(found), alreadyMember: await this.isMember(found, userId) };
  }

  /** Joins what the code opens. Joining twice is fine and changes nothing. */
  async accept(userId: string, code: string): Promise<JoinTarget & { user: PublicUserView }> {
    const found = await this.find(code);

    this.refuseOwnInvite(found, userId);

    if (found.type === 'friend') {
      return this.befriend(userId, found.row);
    }

    const { joiner: user, joinedNow } = await this.dataSource.transaction(async (manager) => {
      const joiner = await manager.getRepository(UserEntity).findOneOrFail({ where: { id: userId } });
      const result =
        found.type === 'playlist'
          ? await manager
              .getRepository(PlaylistMemberEntity)
              .createQueryBuilder()
              .insert()
              .values({ playlistId: found.row.id, userId })
              .orIgnore()
              .execute()
          : await manager
              .getRepository(GroupMemberEntity)
              .createQueryBuilder()
              .insert()
              .values({ groupId: found.row.id, userId })
              .orIgnore()
              .execute();
      const joinedNow = (result.raw as unknown[]).length > 0;

      if (joinedNow && found.row.ownerId !== userId) {
        const owner = await manager.getRepository(UserEntity).findOne({ where: { id: found.row.ownerId } });
        const link = found.type === 'playlist' ? `/playlist/${found.row.id}` : `/group/${found.row.id}`;

        await this.notifications.notify(
          [
            {
              userId,
              title: `You joined ${found.name}`,
              body: `${owner ? firstName(owner.name) : 'The owner'} and the others can now see your picks there.`,
              link,
            },
            {
              userId: found.row.ownerId,
              title: `${firstName(joiner.name)} joined ${found.name}`,
              body: `@${joiner.handle} used your invite code.`,
              link,
            },
          ],
          manager,
        );
      }

      return { joiner, joinedNow };
    });

    if (joinedNow) {
      await this.updates.record([
        {
          targetType: found.type,
          targetId: found.row.id,
          groupId: found.type === 'playlist' ? found.row.groupId : null,
          actorId: userId,
          kind: 'joined',
        },
      ]);
    }

    return { type: found.type, id: found.row.id, name: found.name, alreadyMember: false, user: toPublicUserView(user) };
  }

  /** Someone's friend invite code, made the first time they ask for it. */
  async mine(userId: string): Promise<FriendInviteView> {
    const users = this.dataSource.getRepository(UserEntity);
    const user = await users.findOneOrFail({ where: { id: userId } });

    if (user.inviteCode) {
      return { code: user.inviteCode };
    }

    // Only fills an empty code, so two first visits at once still end with one code.
    await users
      .createQueryBuilder()
      .update()
      .set({ inviteCode: await this.codes.unused() })
      .where('id = :userId AND invite_code IS NULL', { userId })
      .execute();

    const saved = await users.findOneOrFail({ where: { id: userId } });

    return { code: saved.inviteCode as string };
  }

  /** Replaces someone's friend invite code. The old link stops working; friends stay friends. */
  async resetMine(userId: string): Promise<FriendInviteView> {
    const code = await this.codes.unused();

    await this.dataSource.getRepository(UserEntity).update({ id: userId }, { inviteCode: code });

    return { code };
  }

  private async befriend(userId: string, inviter: UserEntity): Promise<JoinTarget & { user: PublicUserView }> {
    const user = await this.dataSource.transaction(async (manager) => {
      const joiner = await manager.getRepository(UserEntity).findOneOrFail({ where: { id: userId } });
      const result = await manager
        .getRepository(FriendshipEntity)
        .createQueryBuilder()
        .insert()
        .values([
          { userId, friendId: inviter.id },
          { userId: inviter.id, friendId: userId },
        ])
        .orIgnore()
        .execute();
      const befriendedNow = (result.raw as unknown[]).length > 0;

      if (befriendedNow) {
        await this.notifications.notify(
          [
            {
              userId,
              title: `You and ${firstName(inviter.name)} are friends`,
              body: 'You can see each other’s reviews and ask each other what you thought of a title.',
              link: `/u/${inviter.handle}`,
            },
            {
              userId: inviter.id,
              title: `${firstName(joiner.name)} accepted your invite`,
              body: `You and @${joiner.handle} are friends now.`,
              link: `/u/${joiner.handle}`,
            },
          ],
          manager,
        );
      }

      return joiner;
    });

    return {
      ...this.target({ type: 'friend', row: inviter, name: inviter.name }),
      alreadyMember: false,
      user: toPublicUserView(user),
    };
  }

  private target(found: Found): Omit<JoinTarget, 'alreadyMember'> {
    return found.type === 'friend'
      ? { type: 'friend', id: found.row.id, name: found.name, handle: found.row.handle }
      : { type: found.type, id: found.row.id, name: found.name };
  }

  private refuseOwnInvite(found: Found, userId: string): void {
    if (found.type === 'friend' && found.row.id === userId) {
      throw new ValidationFailedException({ code: 'That’s your own invite. Send it to a friend instead.' });
    }
  }

  private async find(rawCode: string): Promise<Found> {
    const code = normalizeCode(rawCode);

    if (INVITE_CODE_PATTERN.test(code)) {
      const playlist = await this.dataSource.getRepository(PlaylistEntity).findOne({ where: { inviteCode: code } });

      if (playlist) {
        return { type: 'playlist', row: playlist, name: playlist.title };
      }

      const group = await this.dataSource.getRepository(GroupEntity).findOne({ where: { inviteCode: code } });

      if (group) {
        return { type: 'group', row: group, name: group.name };
      }

      const inviter = await this.dataSource.getRepository(UserEntity).findOne({ where: { inviteCode: code } });

      if (inviter) {
        return { type: 'friend', row: inviter, name: inviter.name };
      }
    }

    throw new NotFoundException(
      'That code',
      'INVALID_CODE',
      'That code does not match any invite, playlist or group. Check it and try again.',
    );
  }

  private isMember(found: Found, userId: string): Promise<boolean> {
    if (found.type === 'friend') {
      return this.dataSource.getRepository(FriendshipEntity).exists({ where: { userId, friendId: found.row.id } });
    }

    return found.type === 'playlist'
      ? this.dataSource.getRepository(PlaylistMemberEntity).exists({ where: { playlistId: found.row.id, userId } })
      : this.dataSource.getRepository(GroupMemberEntity).exists({ where: { groupId: found.row.id, userId } });
  }
}
