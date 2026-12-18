import { Controller, Get, Inject, Optional, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { type Envelope, ok } from '../common/envelope.js';
import { CATALOG_ITEM_SINK, type CatalogItemSink } from '../media/media-items.service.js';
import type { CatalogItem } from './catalog-item.js';
import { type CatalogFilters, tidyFilters } from './catalog-filters.js';
import { CatalogService, type SourceStatus } from './catalog.service.js';
import { SearchCatalogQueryDto } from './dto/search-catalog.query.js';
import { SuggestionsQueryDto } from './dto/suggestions.query.js';

export const ATTRIBUTION =
  'Film and show data from TMDB. Music data from MusicBrainz and the Cover Art Archive, or Apple iTunes when MusicBrainz is down.';

type SuggestionsMeta = {
  count: number;
  cached: boolean;
  sources: Record<string, SourceStatus>;
  attribution: string;
};

type SearchMeta = {
  query: string;
  cached: boolean;
  kind: string;
  count: number;
  sources: Record<string, SourceStatus>;
  filters: CatalogFilters;
  attribution: string;
};

@Controller('catalog')
export class CatalogController {
  constructor(
    private readonly catalog: CatalogService,
    /** Saves results so people can add them by id. Missing when there is no database. */
    @Optional() @Inject(CATALOG_ITEM_SINK) private readonly sink?: CatalogItemSink,
  ) {}

  @Get('search')
  async search(
    @Query() { q, kind, limit, yearFrom, yearTo, genre, country }: SearchCatalogQueryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Envelope<CatalogItem[], SearchMeta>> {
    const filters = tidyFilters({ yearFrom, yearTo, genre, country });
    const { items, sources, cached = false } = await this.catalog.search(q, kind, limit, filters);

    await this.sink?.remember(items);
    response.setHeader('X-Cache', cached ? 'HIT' : 'MISS');

    return ok(items, { query: q, cached, kind, count: items.length, sources, filters, attribution: ATTRIBUTION });
  }

  /** Popular titles to start a library with, weighted to the genres the person picked. */
  @Get('suggestions')
  async suggestions(
    @Query() { genres, music, limit }: SuggestionsQueryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Envelope<CatalogItem[], SuggestionsMeta>> {
    const { items, sources, cached = false } = await this.catalog.suggestions(genres, music, limit);

    await this.sink?.remember(items);
    response.setHeader('X-Cache', cached ? 'HIT' : 'MISS');

    return ok(items, { count: items.length, cached, sources, attribution: ATTRIBUTION });
  }
}
