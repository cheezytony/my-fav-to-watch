import { Module } from '@nestjs/common';
import { HttpClient } from '../common/http/http-client.js';
import { BrowseController } from './browse/browse.controller.js';
import { BrowseService } from './browse/browse.service.js';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';
import {
  MUSICBRAINZ_INTERVAL,
  MUSICBRAINZ_MIN_INTERVAL_MS,
  MusicBrainzClient,
} from './providers/musicbrainz.client.js';
import { LinksService } from './links/links.service.js';
import { ItunesClient } from './providers/itunes.client.js';
import { DeezerClient } from './providers/deezer.client.js';
import { SpotifyClient } from './providers/spotify.client.js';
import { TmdbClient } from './providers/tmdb.client.js';

@Module({
  controllers: [CatalogController, BrowseController],
  providers: [
    HttpClient,
    TmdbClient,
    { provide: MUSICBRAINZ_INTERVAL, useValue: MUSICBRAINZ_MIN_INTERVAL_MS },
    MusicBrainzClient,
    ItunesClient,
    DeezerClient,
    SpotifyClient,
    CatalogService,
    LinksService,
    BrowseService,
  ],
  exports: [TmdbClient],
})
export class CatalogModule {}
