import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource, EntityManager } from 'typeorm';
import { GroupEntity } from '../groups/group.entity.js';
import { PlaylistEntity } from '../playlists/playlist.entity.js';
import { UserEntity } from '../users/user.entity.js';
import { makeInviteCode } from './invite-code.js';

/** Codes are unique across playlists, groups and friend invites, so one code always names one thing. */
@Injectable()
export class InviteCodesService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async unused(manager: EntityManager = this.dataSource.manager): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = makeInviteCode();
      const taken =
        (await manager.getRepository(PlaylistEntity).exists({ where: { inviteCode: code } })) ||
        (await manager.getRepository(GroupEntity).exists({ where: { inviteCode: code } })) ||
        (await manager.getRepository(UserEntity).exists({ where: { inviteCode: code }, withDeleted: true }));

      if (!taken) {
        return code;
      }
    }

    // 32^8 codes: five collisions in a row means something else is wrong.
    throw new Error('Could not find an unused invite code');
  }
}
