import { Controller, Get, Inject, Optional, Param, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { type Envelope, ok } from '../../common/envelope.js';
import { CATALOG_ITEM_SINK, type CatalogItemSink } from '../../media/media-items.service.js';
import { ATTRIBUTION } from '../catalog.controller.js';
import { BrowseHintsQueryDto } from '../dto/browse-hints.query.js';
import { BrowseService } from './browse.service.js';
import type { ArtistPage, BrowseSource, PersonPage, TitleDetails } from './browse.types.js';

type BrowseMeta = { cached: boolean; source: BrowseSource; attribution: string };

/**
 * Pages to browse from a title: the title with its people, a person's films and shows, an artist's
 * discography. Short versions of titles on these pages open as full titles through items/:id.
 */
@Controller('catalog')
export class BrowseController {
  constructor(
    private readonly browse: BrowseService,
    /** Saves an opened title so people can add it by id. Missing when there is no database. */
    @Optional() @Inject(CATALOG_ITEM_SINK) private readonly sink?: CatalogItemSink,
  ) {}

  /** A title with its director, creators and cast, or its artists; an album's tracklist; a track's album. */
  @Get('items/:id')
  async title(
    @Param('id') id: string,
    @Query() hints: BrowseHintsQueryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Envelope<TitleDetails, BrowseMeta>> {
    const { value, source, cached } = await this.browse.title(id, hints);

    await this.sink?.rememberNew([value.item]);

    return this.answer(response, value, source, cached);
  }

  /** What a person acted in, and what they worked on behind the camera, most popular first. */
  @Get('people/:id')
  async person(
    @Param('id') id: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Envelope<PersonPage, BrowseMeta>> {
    const { value, source, cached } = await this.browse.person(id);

    return this.answer(response, value, source, cached);
  }

  /** An artist's albums, EPs and singles, newest first. */
  @Get('artists/:id')
  async artist(
    @Param('id') id: string,
    @Query() hints: BrowseHintsQueryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Envelope<ArtistPage, BrowseMeta>> {
    const { value, source, cached } = await this.browse.artist(id, hints);

    return this.answer(response, value, source, cached);
  }

  private answer<T>(response: Response, value: T, source: BrowseSource, cached: boolean): Envelope<T, BrowseMeta> {
    response.setHeader('X-Cache', cached ? 'HIT' : 'MISS');

    return ok(value, { cached, source, attribution: ATTRIBUTION });
  }
}
