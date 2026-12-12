import { Controller, Get, Query } from '@nestjs/common';
import { type Envelope, ok } from '../common/envelope.js';
import type { CatalogItem } from './catalog-item.js';
import { CatalogService, type SourceStatus } from './catalog.service.js';
import { SearchCatalogQueryDto } from './dto/search-catalog.query.js';

export const ATTRIBUTION = 'Film and show data from TMDB. Music data from MusicBrainz and the Cover Art Archive.';

type SearchMeta = {
  query: string;
  kind: string;
  count: number;
  sources: Record<string, SourceStatus>;
  attribution: string;
};

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('search')
  async search(@Query() { q, kind, limit }: SearchCatalogQueryDto): Promise<Envelope<CatalogItem[], SearchMeta>> {
    const { items, sources } = await this.catalog.search(q, kind, limit);

    return ok(items, { query: q, kind, count: items.length, sources, attribution: ATTRIBUTION });
  }
}
