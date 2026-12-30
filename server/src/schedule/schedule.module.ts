import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogModule } from '../catalog/catalog.module.js';
import { MediaItemEntity } from '../media/media-item.entity.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { EpisodesService } from './episodes.service.js';
import { PlannerService } from './planner.service.js';
import { PromptsService } from './prompts.service.js';
import { PushController } from './push/push.controller.js';
import { PushSubscriptionEntity } from './push/push-subscription.entity.js';
import { PushService } from './push/push.service.js';
import { ScheduleController } from './schedule.controller.js';
import { ScheduleSettingsEntity } from './schedule-settings.entity.js';
import { ScheduleService } from './schedule.service.js';
import { SeriesPlanEntity } from './series-plan.entity.js';
import { SweepController } from './sweep.controller.js';
import { WatchEventEntity } from './watch-event.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ScheduleSettingsEntity,
      SeriesPlanEntity,
      WatchEventEntity,
      PushSubscriptionEntity,
      MediaItemEntity,
    ]),
    CatalogModule,
    NotificationsModule,
  ],
  controllers: [ScheduleController, SweepController, PushController],
  providers: [EpisodesService, PlannerService, ScheduleService, PromptsService, PushService],
})
export class ScheduleModule {}
