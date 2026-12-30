import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, UserId } from '../auth/auth.guard.js';
import { type Envelope, ok } from '../common/envelope.js';
import type { PublicUserView } from '../users/user.view.js';
import { InviteCodeDto } from './dto/invite.dto.js';
import { type FriendInviteView, type JoinTarget, InvitesService } from './invites.service.js';

@Controller('invites')
@UseGuards(AuthGuard)
export class InvitesController {
  constructor(private readonly invites: InvitesService) {}

  /** The signed-in person's own friend invite, made on first ask. */
  @Get('mine')
  async mine(@UserId() userId: string): Promise<Envelope<FriendInviteView, null>> {
    return ok(await this.invites.mine(userId), null);
  }

  @Post('mine/reset')
  @HttpCode(200)
  async resetMine(@UserId() userId: string): Promise<Envelope<FriendInviteView, null>> {
    return ok(await this.invites.resetMine(userId), null);
  }

  @Post('resolve')
  @HttpCode(200)
  async resolve(@UserId() userId: string, @Body() body: InviteCodeDto): Promise<Envelope<JoinTarget, null>> {
    return ok(await this.invites.resolve(userId, body.code), null);
  }

  @Post('accept')
  @HttpCode(200)
  async accept(
    @UserId() userId: string,
    @Body() body: InviteCodeDto,
  ): Promise<Envelope<JoinTarget & { user: PublicUserView }, null>> {
    return ok(await this.invites.accept(userId, body.code), null);
  }
}
