import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PushController } from './push.controller.js';
import { PushSubscriptionEntity } from './push-subscription.entity.js';
import { PushService } from './push.service.js';

/** Web push to the browsers people allowed. Watch asks and playlist, group and library updates both send through it. */
@Module({
  imports: [TypeOrmModule.forFeature([PushSubscriptionEntity])],
  controllers: [PushController],
  providers: [PushService],
  exports: [PushService],
})
export class PushModule {}
