import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FriendsModule } from '../friends/friends.module.js';
import { LibraryEntryEntity } from '../library/library-entry.entity.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { ReviewRequestEntity } from './review-request.entity.js';
import { ReviewsController } from './reviews.controller.js';
import { ReviewsService } from './reviews.service.js';

/** Reviews are library entries' ratings and notes; this module adds friends asking each other for them. */
@Module({
  imports: [TypeOrmModule.forFeature([ReviewRequestEntity, LibraryEntryEntity]), FriendsModule, NotificationsModule],
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
