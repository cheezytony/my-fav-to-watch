import { Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, UserId } from '../auth/auth.guard.js';
import { type Envelope, ok } from '../common/envelope.js';
import type { NotificationView } from './notification.view.js';
import { NotificationsService } from './notifications.service.js';

@Controller('notifications')
@UseGuards(AuthGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  async list(@UserId() userId: string): Promise<Envelope<NotificationView[], null>> {
    return ok(await this.notifications.list(userId), null);
  }

  @Post('read')
  @HttpCode(200)
  async read(@UserId() userId: string): Promise<Envelope<{ read: true }, null>> {
    await this.notifications.markAllRead(userId);

    return ok({ read: true as const }, null);
  }
}
