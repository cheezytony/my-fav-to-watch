import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MediaItemEntity } from './media-item.entity.js';
import { CATALOG_ITEM_SINK, MediaItemsService } from './media-items.service.js';

/** Global so catalog search can save what it finds without depending on the database module. */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([MediaItemEntity])],
  providers: [MediaItemsService, { provide: CATALOG_ITEM_SINK, useExisting: MediaItemsService }],
  exports: [MediaItemsService, CATALOG_ITEM_SINK],
})
export class MediaModule {}
