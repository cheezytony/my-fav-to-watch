import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { InvitesController } from './invites.controller.js';
import { InvitesService } from './invites.service.js';

@Module({
  imports: [NotificationsModule, SubscriptionsModule],
  controllers: [InvitesController],
  providers: [InvitesService],
})
export class InvitesModule {}
