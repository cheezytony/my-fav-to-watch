import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, type Repository } from 'typeorm';
import { PasskeyEntity } from '../auth/passkeys/passkey.entity.js';
import { UnauthorizedException } from '../common/errors/app-exceptions.js';
import type { UpdateMeDto } from './dto/update-me.dto.js';
import { UserEntity } from './user.entity.js';
import { toPublicUserView, toUserView, type PublicUserView, type UserView } from './user.view.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity) private readonly users: Repository<UserEntity>,
    @InjectRepository(PasskeyEntity) private readonly passkeys: Repository<PasskeyEntity>,
  ) {}

  /** The signed-in person. A token for a deleted account is treated as signed out. */
  async requireById(id: string): Promise<UserEntity> {
    const user = await this.users.findOne({ where: { id } });

    if (!user) {
      throw new UnauthorizedException();
    }

    return user;
  }

  async getMe(id: string): Promise<UserView> {
    return this.viewOf(await this.requireById(id));
  }

  async updateMe(id: string, changes: UpdateMeDto): Promise<UserView> {
    const user = await this.requireById(id);

    Object.assign(user, Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined)));

    return this.viewOf(await this.users.save(user));
  }

  private async viewOf(user: UserEntity): Promise<UserView> {
    return toUserView(user, { passkeyCount: await this.passkeys.count({ where: { userId: user.id } }) });
  }

  findByHandle(handle: string): Promise<UserEntity | null> {
    return this.users.findOne({ where: { handle: handle.toLowerCase() } });
  }

  async publicViews(ids: string[]): Promise<Map<string, PublicUserView>> {
    const rows = ids.length ? await this.users.find({ where: { id: In(ids) } }) : [];

    return new Map(rows.map((row) => [row.id, toPublicUserView(row)]));
  }
}
