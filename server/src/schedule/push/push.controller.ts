import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, UserId } from '../../auth/auth.guard.js';
import { type Envelope, ok } from '../../common/envelope.js';
import { RemovePushSubscriptionDto, SavePushSubscriptionDto } from './push.dto.js';
import { PushService } from './push.service.js';

@Controller('push')
@UseGuards(AuthGuard)
export class PushController {
  constructor(private readonly push: PushService) {}

  /** The key a browser subscribes with; null means this server sends no web push. */
  @Get('key')
  key(): Envelope<{ publicKey: string | null }, null> {
    return ok({ publicKey: this.push.publicKey() }, null);
  }

  @Post('subscriptions')
  @HttpCode(200)
  async save(
    @UserId() userId: string,
    @Body() body: SavePushSubscriptionDto,
  ): Promise<Envelope<{ saved: true }, null>> {
    await this.push.save(userId, body);

    return ok({ saved: true as const }, null);
  }

  @Post('subscriptions/remove')
  @HttpCode(200)
  async remove(
    @UserId() userId: string,
    @Body() body: RemovePushSubscriptionDto,
  ): Promise<Envelope<{ removed: true }, null>> {
    await this.push.remove(userId, body.endpoint);

    return ok({ removed: true as const }, null);
  }
}
