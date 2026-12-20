import { Controller, Get, Headers, Inject, Optional, Param, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { type Envelope, ok } from '../common/envelope.js';
import { ValidationFailedException } from '../common/errors/app-exceptions.js';
import { CATALOG_ITEM_SINK, type CatalogItemSink } from '../media/media-items.service.js';
import type { CatalogItem } from './catalog-item.js';
import type { CatalogFilters } from './catalog-filters.js';
import { searchFilters } from './dto/search-filters.js';
import { CatalogService, type SourceStatus } from './catalog.service.js';
import { SearchCatalogQueryDto } from './dto/search-catalog.query.js';
import { SuggestionsQueryDto } from './dto/suggestions.query.js';
import { LinksQueryDto } from './dto/links.query.js';
import { LinksService } from './links/links.service.js';
import { encodeCursor, parseCursor } from './search-cursor.js';
import { DEFAULT_REGION, LINKS_ATTRIBUTION, type MediaLinks, REGION_PATTERN } from './links/media-links.js';

export const ATTRIBUTION =
  'Film and show data from TMDB. Music data from MusicBrainz and the Cover Art Archive, or Apple iTunes when MusicBrainz is down.';

type SuggestionsMeta = {
  count: number;
  cached: boolean;
  sources: Record<string, SourceStatus>;
  attribution: string;
};

type LinksMeta = { cached: boolean; attribution: string };

type SearchMeta = {
  query: string;
  cached: boolean;
  kind: string;
  count: number;
  /** The most titles one page holds. */
  pageSize: number;
  /** The cursor this page was asked with, null for the first page. */
  cursor: string | null;
  /** Pass as `cursor` for the next page; null when there are no more results. */
  nextCursor: string | null;
  hasMore: boolean;
  sources: Record<string, SourceStatus>;
  filters: CatalogFilters;
  attribution: string;
};

@Controller('catalog')
export class CatalogController {
  constructor(
    private readonly catalog: CatalogService,
    private readonly links: LinksService,
    /** Saves results so people can add them by id. Missing when there is no database. */
    @Optional() @Inject(CATALOG_ITEM_SINK) private readonly sink?: CatalogItemSink,
  ) {}

  @Get('search')
  async search(
    @Query() query: SearchCatalogQueryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Envelope<CatalogItem[], SearchMeta>> {
    const { q, kind, limit, cursor } = query;
    const filters = searchFilters(query);
    const position = parseCursor(cursor);

    if (position === null) {
      throw new ValidationFailedException({ cursor: 'cursor must be a nextCursor from an earlier page' });
    }

    const { items, sources, nextCursor, cached = false } = await this.catalog.search(q, kind, limit, filters, position);
    const next = nextCursor ? encodeCursor(nextCursor) : null;

    await this.sink?.remember(items);
    response.setHeader('X-Cache', cached ? 'HIT' : 'MISS');

    return ok(items, {
      query: q,
      cached,
      kind,
      count: items.length,
      pageSize: limit,
      cursor: cursor ?? null,
      nextCursor: next,
      hasMore: next !== null,
      sources,
      filters,
      attribution: ATTRIBUTION,
    });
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

  /**
   * Where a title can be played: music apps for an album or track, streaming services, rentals and
   * shops for a film or show. The country is the one asked for, else the one Vercel sees the
   * request come from.
   */
  @Get('items/:id/links')
  async itemLinks(
    @Param('id') id: string,
    @Query() { region, title, creator }: LinksQueryDto,
    @Headers('x-vercel-ip-country') seenCountry: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Envelope<MediaLinks, LinksMeta>> {
    const country = region ?? (REGION_PATTERN.test(seenCountry ?? '') ? (seenCountry as string) : DEFAULT_REGION);
    const subject = await this.links.subject(id, { title, creator });
    const { value, cached } = await this.links.linksFor(subject, country);

    response.setHeader('X-Cache', cached ? 'HIT' : 'MISS');

    return ok(value, { cached, attribution: LINKS_ATTRIBUTION });
  }
}
