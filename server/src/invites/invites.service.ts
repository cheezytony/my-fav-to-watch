import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { NotFoundException } from '../common/errors/app-exceptions.js';
import { GroupMemberEntity } from '../groups/group-member.entity.js';
import { GroupEntity } from '../groups/group.entity.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PlaylistMemberEntity } from '../playlists/playlist-member.entity.js';
import { PlaylistEntity } from '../playlists/playlist.entity.js';
import { UserEntity } from '../users/user.entity.js';
import { type PublicUserView, toPublicUserView } from '../users/user.view.js';
import { INVITE_CODE_PATTERN, normalizeCode } from './invite-code.js';

export type JoinTarget = { type: 'playlist' | 'group'; id: string; name: string; alreadyMember: boolean };

type Found =
  { type: 'playlist'; row: PlaylistEntity; name: string } | { type: 'group'; row: GroupEntity; name: string };

const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

@Injectable()
export class InvitesService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
  ) {}

  async resolve(userId: string, code: string): Promise<JoinTarget> {
    const found = await this.find(code);

    return { type: found.type, id: found.row.id, name: found.name, alreadyMember: await this.isMember(found, userId) };
  }

  /** Joins what the code opens. Joining twice is fine and changes nothing. */
  async accept(userId: string, code: string): Promise<JoinTarget & { user: PublicUserView }> {
    const found = await this.find(code);

    const user = await this.dataSource.transaction(async (manager) => {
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

      return joiner;
    });

    return { type: found.type, id: found.row.id, name: found.name, alreadyMember: false, user: toPublicUserView(user) };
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
    }

    throw new NotFoundException(
      'That code',
      'INVALID_CODE',
      'That code does not match any playlist or group. Check it and try again.',
    );
  }

  private isMember(found: Found, userId: string): Promise<boolean> {
    return found.type === 'playlist'
      ? this.dataSource.getRepository(PlaylistMemberEntity).exists({ where: { playlistId: found.row.id, userId } })
      : this.dataSource.getRepository(GroupMemberEntity).exists({ where: { groupId: found.row.id, userId } });
  }
}
