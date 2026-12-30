import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReviewsModule } from '../reviews/reviews.module.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { LibraryEntryEntity } from './library-entry.entity.js';
import { LibraryController } from './library.controller.js';
import { LibraryService } from './library.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([LibraryEntryEntity]), ReviewsModule, SubscriptionsModule],
  controllers: [LibraryController],
  providers: [LibraryService],
  exports: [LibraryService],
})
export class LibraryModule {}
