# My Fav to Watch catalog API

A small NestJS service that searches real catalogs for the app: films and shows from TMDB, albums and tracks from MusicBrainz, with cover art from the Cover Art Archive, and from Apple's iTunes Search API when MusicBrainz is down. Results are cached in Redis.

## Set it up

You need Node 22.12 or newer and a Redis server.

1. Get a TMDB API Read Access Token: sign in at themoviedb.org, open Settings, then API, and copy the "API Read Access Token" (the long one, not the short API key).
2. Copy the settings and fill them in:

   ```bash
   cd server
   cp .env.example .env
   ```

   - `TMDB_READ_ACCESS_TOKEN`: the token from step 1. It stays in `.env`, which git ignores.
   - `MUSICBRAINZ_USER_AGENT`: MusicBrainz asks every app to name itself and give a contact, like `MyFavToWatch/0.1 ( you@example.com )`. Put your own contact in place of the placeholder.
   - `REDIS_URL`: for example `redis://localhost:6379`, or a hosted `rediss://` URL such as Upstash. Optional: without it each instance caches in memory.
   - `CORS_ORIGINS`: where the web app runs, comma separated. `http://localhost:8081` is Expo's web dev server.

3. Run it:

   ```bash
   npm install
   npm run start:dev     # builds, then serves on PORT (3001 by default)
   ```

The server checks every setting when it starts and stops with a clear message if one is missing or wrong.

## Deploy on Vercel

Make a Vercel project from this repo with **Root Directory** `server`. `server/vercel.json` sets the rest: it runs `npm run build`, serves the app through the function in `api/index.js` (which boots Nest once per instance from `dist/serverless.js`) and sends every path to it, so the routes stay under `/api/v1`.

Set `TMDB_READ_ACCESS_TOKEN`, `MUSICBRAINZ_USER_AGENT` and `CORS_ORIGINS` (the frontend's URL) in the project's environment variables. Add `REDIS_URL` for a shared cache.

## Endpoints

All answers use the `{ data, meta, error }` envelope.

- `GET /api/v1/catalog/search?q=fallout&kind=all&limit=12`
  - `q`: 2 to 100 characters.
  - `kind`: `all`, `movie`, `show`, `album` or `track`. Default `all`.
  - `limit`: 1 to 20. Default 12.
  - `yearFrom`, `yearTo`: optional, 1870 to 2100. Give both the same for one year. A reversed range is swapped.
  - `genre`: optional, 2 to 40 letters, digits, spaces and `&+'-`. Matches whole words, so `drama` finds `Drama` and `sci fi` finds `Science Fiction` and `Sci-Fi & Fantasy`.
  - `country`: optional ISO 3166 two-letter code, such as `NG`. Films and shows match their TMDB origin country (production countries when none is given). Albums and tracks match the MusicBrainz release country. Worldwide releases (`XW`) name no country, so many recent albums can't be found this way.
  - `meta.filters` echoes the filters that were applied.
  - `meta.sources` says whether TMDB, MusicBrainz and, when it stood in, iTunes answered (`ok` or `unavailable`). When MusicBrainz fails, albums and tracks come from iTunes instead, except for a `country` search, since iTunes doesn't know where music comes from. When one source is down you still get the other's results. When every source is down the answer is 502 `UPSTREAM_UNAVAILABLE`.
  - `meta.attribution` is the credit line to show with the results.
- `GET /api/v1/health`: `{ status: 'ok', cache: 'up' | 'down', cacheStore: 'redis' | 'memory' }`. `cacheStore` is `memory` when no `REDIS_URL` is set.

Ids fit the app's 40-character limit: `tmm_` and `tmt_` with a TMDB id for films and shows, `mba_` with a release group id for albums, `mbt_` with a recording id for tracks.

## How it behaves

- **Caching:** searches are kept for 6 hours (10 minutes when nothing was found) and TMDB title details for 7 days, under keys like `search:tmdb:movie:<hash>` and `tmdb:movie:<id>:details`. If Redis is down, searches still work, just without the cache, and the server logs it once.
- **MusicBrainz limits:** MusicBrainz allows one request a second. The service keeps to that, and when more than a few calls are waiting it reports MusicBrainz as busy for that search instead of making people wait. When MusicBrainz answers 502, 503 or 504 it tries once more a second later; if that fails too, searches skip MusicBrainz for a minute and use iTunes.
- **Logging:** JSON lines with a request id. A safe `x-request-id` header is reused and echoed back; otherwise one is made. The TMDB token and auth headers are redacted.
- **Errors:** validation problems are 400 `VALIDATION_FAILED` with the messages in `details`. Unknown errors are 500 `INTERNAL_ERROR`, logged with their stack and not shown to callers.

## Credit the sources

TMDB's terms ask apps to show its logo or name and say: "This product uses the TMDB API but is not endorsed or certified by TMDB." The app shows the credit line under search results; put the full sentence on an About screen before release. MusicBrainz data is CC0, and cover art comes from the Cover Art Archive.

## Scripts

```bash
npm run build       # tsc to dist/
npm start           # node dist/main.js (settings from the environment)
npm run typecheck
npm run lint        # ESLint
npm run format      # Prettier
npm test            # unit and API tests (Jest + Supertest); no network, Redis or token needed
npm run test:cov
```

The tests fake TMDB and MusicBrainz and use an in-memory cache, so they run anywhere.
