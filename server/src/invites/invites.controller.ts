import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, UserId } from '../auth/auth.guard.js';
import { type Envelope, ok } from '../common/envelope.js';
import type { PublicUserView } from '../users/user.view.js';
import { InviteCodeDto } from './dto/invite.dto.js';
import { type JoinTarget, InvitesService } from './invites.service.js';

@Controller('invites')
@UseGuards(AuthGuard)
export class InvitesController {
  constructor(private readonly invites: InvitesService) {}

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
