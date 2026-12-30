import { Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards } from '@nestjs/common';
import { AuthGuard, UserId } from '../auth/auth.guard.js';
import { type Envelope, ok } from '../common/envelope.js';
import { SubscriptionTargetParams } from './dto/subscription-target.dto.js';
import { SubscriptionsService } from './subscriptions.service.js';
import type { SubscriptionView, UpdatesMeta, UpdateStoryView } from './update-story.view.js';
import { UpdatesService } from './updates.service.js';

@Controller()
@UseGuards(AuthGuard)
export class SubscriptionsController {
  constructor(
    private readonly subscriptions: SubscriptionsService,
    private readonly updates: UpdatesService,
  ) {}

  @Get('subscriptions')
  async list(@UserId() userId: string): Promise<Envelope<SubscriptionView[], null>> {
    return ok(await this.subscriptions.list(userId), null);
  }

  @Get('subscriptions/:type/:id')
  async status(
    @UserId() userId: string,
    @Param() { type, id }: SubscriptionTargetParams,
  ): Promise<Envelope<{ subscribed: boolean }, null>> {
    return ok({ subscribed: await this.subscriptions.isSubscribed(userId, type, id) }, null);
  }

  @Put('subscriptions/:type/:id')
  async subscribe(
    @UserId() userId: string,
    @Param() { type, id }: SubscriptionTargetParams,
  ): Promise<Envelope<{ subscribed: boolean }, null>> {
    await this.subscriptions.subscribe(userId, type, id);

    return ok({ subscribed: true }, null);
  }

  @Delete('subscriptions/:type/:id')
  async unsubscribe(
    @UserId() userId: string,
    @Param() { type, id }: SubscriptionTargetParams,
  ): Promise<Envelope<{ subscribed: boolean }, null>> {
    await this.subscriptions.unsubscribe(userId, type, id);

    return ok({ subscribed: false }, null);
  }

  /** Changes to what they subscribe to, as stories, newest first. */
  @Get('updates')
  async feed(@UserId() userId: string): Promise<Envelope<UpdateStoryView[], UpdatesMeta>> {
    const { stories, meta } = await this.updates.feed(userId);

    return ok(stories, meta);
  }

  /** For the badge: how many stories came since they last opened the feed. */
  @Get('updates/unread')
  async unread(@UserId() userId: string): Promise<Envelope<{ count: number }, null>> {
    return ok({ count: await this.updates.unread(userId) }, null);
  }

  @Post('updates/seen')
  @HttpCode(200)
  async seen(@UserId() userId: string): Promise<Envelope<{ seen: true }, null>> {
    await this.updates.markSeen(userId);

    return ok({ seen: true as const }, null);
  }
}
