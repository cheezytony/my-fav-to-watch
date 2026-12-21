import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, type Repository } from 'typeorm';
import type { CatalogItem } from '../catalog/catalog-item.js';
import { AppLogger } from '../common/logging/app-logger.js';
import { MediaItemEntity } from './media-item.entity.js';
import { fromCatalogItem } from './media-item.js';

/** Hands catalog search results to the database. Catalog search uses it only when one is set up. */
export const CATALOG_ITEM_SINK = Symbol('CATALOG_ITEM_SINK');

export type CatalogItemSink = {
  remember(items: CatalogItem[]): Promise<void>;
  /** Saves titles the database doesn't hold yet and leaves saved ones as they are. */
  rememberNew(items: CatalogItem[]): Promise<void>;
  /** The saved title with this id, or null. */
  find(id: string): Promise<Pick<CatalogItem, 'id' | 'kind' | 'title' | 'creator'> | null>;
};

/**
 * Titles people can add. Search results are saved as they are shown, so adding one later needs
 * only its id, and the details always come from the catalog source rather than the app.
 */
@Injectable()
export class MediaItemsService implements CatalogItemSink {
  constructor(
    @InjectRepository(MediaItemEntity) private readonly items: Repository<MediaItemEntity>,
    private readonly logger: AppLogger,
  ) {}

  /** Never fails a search: a write that fails is logged and the results are still shown. */
  async remember(items: CatalogItem[]): Promise<void> {
    if (items.length === 0) {
      return;
    }

    try {
      await this.items.upsert(items.map(fromCatalogItem), { conflictPaths: ['id'], skipUpdateIfNoValuesChanged: true });
    } catch (error) {
      this.logger.warn(
        { msg: 'Could not save search results', count: items.length, err: (error as Error).message },
        MediaItemsService.name,
      );
    }
  }

  /**
   * Like remember, but a title already saved keeps its row. Browse pages see less of a title than
   * search does (no genres for an album, say), so they must not overwrite what search saved.
   */
  async rememberNew(items: CatalogItem[]): Promise<void> {
    if (items.length === 0) {
      return;
    }

    try {
      // A page can list one title twice (a director who also wrote it); save each once.
      const unique = [...new Map(items.map((item) => [item.id, item])).values()];

      await this.items.createQueryBuilder().insert().values(unique.map(fromCatalogItem)).orIgnore().execute();
    } catch (error) {
      this.logger.warn(
        { msg: 'Could not save browsed titles', count: items.length, err: (error as Error).message },
        MediaItemsService.name,
      );
    }
  }

  async find(id: string): Promise<Pick<CatalogItem, 'id' | 'kind' | 'title' | 'creator'> | null> {
    const row = await this.items.findOne({
      select: { id: true, kind: true, title: true, creator: true },
      where: { id },
    });

    return row ? { id: row.id, kind: row.kind as CatalogItem['kind'], title: row.title, creator: row.creator } : null;
  }

  /** The ids, in the order given, that are known titles. */
  async knownIds(ids: string[]): Promise<string[]> {
    if (ids.length === 0) {
      return [];
    }

    const rows = await this.items.find({ select: { id: true }, where: { id: In(ids) } });
    const known = new Set(rows.map((row) => row.id));

    return ids.filter((id) => known.has(id));
  }
}
