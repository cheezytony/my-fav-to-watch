import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LibraryEntryEntity } from '../library/library-entry.entity.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module.js';
import { PlaylistItemEntity } from './playlist-item.entity.js';
import { PlaylistMemberEntity } from './playlist-member.entity.js';
import { PlaylistEntity } from './playlist.entity.js';
import { PlaylistsController } from './playlists.controller.js';
import { PlaylistsService } from './playlists.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([PlaylistEntity, PlaylistMemberEntity, PlaylistItemEntity, LibraryEntryEntity]),
    NotificationsModule,
    SubscriptionsModule,
  ],
  controllers: [PlaylistsController],
  providers: [PlaylistsService],
  exports: [PlaylistsService],
})
export class PlaylistsModule {}
