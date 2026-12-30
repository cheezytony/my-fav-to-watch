import { Module } from '@nestjs/common';
import { PushModule } from '../schedule/push/push.module.js';
import { SubscriptionsController } from './subscriptions.controller.js';
import { SubscriptionsService } from './subscriptions.service.js';
import { UpdatesService } from './updates.service.js';

/** Subscriptions to playlists, groups and libraries, and the updates feed. Writers record changes through UpdatesService. */
@Module({
  imports: [PushModule],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService, UpdatesService],
  exports: [UpdatesService],
})
export class SubscriptionsModule {}
