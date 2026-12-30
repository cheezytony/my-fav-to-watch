# My Fav to Watch API

A NestJS service for the app. It keeps accounts, libraries, playlists, groups and invite codes in Postgres, and searches real catalogs: films and shows from TMDB, albums and tracks from MusicBrainz, with cover art from the Cover Art Archive, and from Apple's iTunes Search API when MusicBrainz is down. Results are cached in Redis.

## Set it up

You need Node 22.12 or newer. Postgres 14 or newer is needed for accounts; Redis is optional.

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
   - `DATABASE_URL`: a Postgres connection string. Without it only catalog search runs.
   - `JWT_ACCESS_SECRET`: 32 or more random characters (`openssl rand -base64 48`). Required with `DATABASE_URL`.
   - `WEBAUTHN_ORIGINS`: optional, the https web addresses that may use passkeys, comma separated. Each one works under its own host name, so a passkey made on one address is used on that address only. Without it the https origins in `CORS_ORIGINS` are used, or `localhost` outside production. (`vercel.app` is a public suffix, so two `*.vercel.app` names can't share passkeys.)

3. Run it:

   ```bash
   npm install
   npm run migration:run         # creates the tables
   npm run seed -- --demo        # optional: made-up people, playlists and a group
   npm run start:dev             # builds, then serves on PORT (3001 by default)
   ```

The server checks every setting when it starts and stops with a clear message if one is missing or wrong.

## Deploy on Vercel

Make a Vercel project from this repo with **Root Directory** `server`. `server/vercel.json` sets the rest: it runs `npm run build`, serves the app through the function in `api/index.js` (which boots Nest once per instance from `dist/serverless.js`) and sends every path to it, so the routes stay under `/api/v1`.

Set `TMDB_READ_ACCESS_TOKEN`, `MUSICBRAINZ_USER_AGENT` and `CORS_ORIGINS` (the frontend's URL) in the project's environment variables. Add `REDIS_URL` for a shared cache, and `DATABASE_URL` and `JWT_ACCESS_SECRET` for accounts.

Production builds run pending migrations after compiling (`npm run migration:deploy`). It does nothing on preview builds or without `DATABASE_URL`, so previews never change the production schema. To run them by hand: `DATABASE_URL=... npm run migration:run`.

## Endpoints

All answers use the `{ data, meta, error }` envelope. Lists take `page` and `pageSize` and return `meta: { page, pageSize, total, totalPages }`.

### Accounts

Everyone gets an account at the end of onboarding. Without a password or a passkey it lives only on that device (`hasAccount: false`); adding either makes a full account that can sign in anywhere. The user view also has `hasPassword` and `passkeyCount`.

- `POST /api/v1/auth/register` `{ name, handle, favoriteGenres?, starterItemIds?, email?, password? }` → `{ token, refreshToken, user }`. 409 `HANDLE_TAKEN` or `EMAIL_TAKEN`.
- `POST /api/v1/auth/login` `{ email, password }` → the same. 401 `INVALID_CREDENTIALS`; after 8 failed tries for one email in 15 minutes, 429 `TOO_MANY_ATTEMPTS`.
- `POST /api/v1/auth/refresh` `{ refreshToken }` → `{ token, refreshToken }`. Refresh tokens are single use: each call returns a new one. Using an old one again ends every session of that user (401 `SESSION_ENDED`).
- `POST /api/v1/auth/logout` `{ refreshToken }`.
- `POST /api/v1/me/account` `{ email, password }`: turns a device-only account into a full one.
- `GET /api/v1/me`, `PATCH /api/v1/me` `{ name?, bio?, favoriteGenres?, isProfilePublic? }`.

Passkeys (WebAuthn, through `@simplewebauthn/server`). Each prompt answers `{ challengeId, options }`: pass `options` to the browser and send its answer back with the `challengeId`. Challenges last five minutes, live in the cache and work once.

- `POST /api/v1/auth/passkeys/options` → sign-in options for the address in the request's `Origin` header (the first https address when there is none). No account is named; the device offers its passkeys for that address. 400 `PASSKEY_SITE_NOT_ALLOWED` for an address that isn't listed.
- `POST /api/v1/auth/passkeys/sign-in` `{ challengeId, response }` → `{ token, refreshToken, user }`. 401 `PASSKEY_UNKNOWN` for a passkey that isn't (or is no longer) on an account, 401 `PASSKEY_NOT_VERIFIED`, 400 `PASSKEY_EXPIRED`.
- `GET /api/v1/me/passkeys` → `[{ id, name, synced, createdAt, lastUsedAt }]`.
- `POST /api/v1/me/passkeys/options` → options to add one (409 `PASSKEY_LIMIT` at 20), then `POST /api/v1/me/passkeys` `{ challengeId, response, name? }` → the new passkey. 409 `PASSKEY_EXISTS`.
- `DELETE /api/v1/me/passkeys/:id`.

Without an allowed address (see `WEBAUTHN_ORIGINS` above) the passkey routes answer 503 `PASSKEYS_UNAVAILABLE`. Only the public key is stored.

Send `Authorization: Bearer <token>`. Access tokens last 15 minutes by default; refresh tokens 60 days. Passwords are hashed with scrypt; refresh tokens are stored only as SHA-256 hashes.

### Libraries, playlists, groups, invites, people

- `GET|POST /library`, `GET|PATCH|DELETE /library/:id`. Add with `{ itemId, status?, rating?, note?, isPublic? }`. `itemId` must be a title that catalog search has returned (search results are saved as they are shown), otherwise 404 `UNKNOWN_TITLE`.
- `GET|POST /playlists`, `GET|PATCH|DELETE /playlists/:id`, `POST /playlists/:id/items` `{ itemIds }`, `DELETE /playlists/:id/items/:itemId`, `POST /playlists/:id/invite` (new code). Deleting as a member leaves; as the owner deletes. Public playlists can be read without signing in.
- `GET|POST /groups`, `GET|DELETE /groups/:id`.
- `POST /invites/resolve` and `/invites/accept` `{ code }`: a code like `FRDY-MVIE` (any case, dash optional) opens a playlist or a group. 404 `INVALID_CODE`.
- `GET /users/:handle` (a profile), `GET /people`, `GET /notifications`, `POST /notifications/read`.

### Watch schedule

Films and single episodes go on a calendar; a series plan fills the person's weekly watch times with a show's aired episodes, in order, at most `episodesPerDay` a day, four weeks ahead. Anything placed or moved by hand stays put (`pinned`); episodes a plan filled in move whenever watch times or other events change, keeping their ids. Episode names and lengths come from TMDB's season pages (45 minutes when TMDB gives none); a film's length from its saved runtime (2 hours when unknown). Scheduling a title adds it to the library as unwatched. Times are instants; watch times are clock times in the saved `timeZone`.

- `GET /schedule/settings?timeZone=Africa/Lagos` → `{ timeZone, slots: [{ day, start, end }], episodesPerDay, saved }`. Before anything is saved: weeknights 8 to 11 PM and weekends 2 to 11 PM in the zone given. `PUT /schedule/settings` `{ timeZone, slots, episodesPerDay? }` saves and refills. `day` 0 is Sunday; `start` and `end` are minutes after midnight.
- `GET /schedule/events?from=&to=` (ISO times, up to 62 days apart) → events overlapping the window, with `status` (`planned`, `watched`, `missed`), `pinned`, `planId` and `needsAnswer`. Tops up series fills at most once an hour per person.
- `POST /schedule/events` `{ itemId, startsAt, endsAt?, season?, episode?, timeZone? }`: a film, or one episode of a show (`season` and `episode` needed). `GET|PATCH|DELETE /schedule/events/:id`; `PATCH` takes `{ startsAt?, endsAt?, status? }` (moving pins it). `POST /schedule/events/:id/reschedule` `{ startsAt? }` moves it to a picked time or the next free watch time it fits in (409 `NO_FREE_TIME` when four weeks have none). `POST /schedule/events/:id/restore` undoes a delete.
- `GET|POST /schedule/series` `{ itemId, season?, episode?, episodesPerDay?, timeZone? }` (409 `ALREADY_PLANNED`), `PATCH /schedule/series/:id` `{ episodesPerDay?, status?: 'active' | 'paused', season?, episode? }`, `DELETE /schedule/series/:id` (its filled-in episodes come off; past ones and ones placed by hand stay).
- `GET /schedule/shows/:itemId/seasons`, `GET /schedule/shows/:itemId/seasons/:season`: seasons (specials left out) and episodes with `minutes` and `airDate`.
- `GET /schedule/prompts`: watches that ended without an answer. Calling it also sends that person's due asks.

**Asks.** When a watch ends, the API asks "Did you watch it?" once, as a notification (`link` `/schedule/event/<id>`) and by web push to every browser the person allowed. A watch with no answer a day after it ends is flagged `missed`; a missed episode goes back in line and the series refills. Asks for one person go out whenever their app calls `/schedule/prompts` (the app does on open and every five minutes while open). For asks to go out when nobody has the app open, a timer must call `GET /schedule/sweep` with `Authorization: Bearer <CRON_SECRET>`: `.github/workflows/schedule-sweep.yml` does this every 15 minutes once the repository has the secrets `SCHEDULE_SWEEP_URL` (the API's address plus `/api/v1/schedule/sweep`) and `CRON_SECRET` (the same value as here). Vercel Cron would send the header itself, but its Hobby plan runs a cron only once a day. Without `CRON_SECRET` the route answers 404.

**Web push.** Set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` (make a pair once with `npx web-push generate-vapid-keys`) and `VAPID_SUBJECT` (`mailto:` or `https:`). `GET /push/key` → `{ publicKey }` (null when push is off), `POST /push/subscriptions` with a browser's `PushSubscription.toJSON()`, `POST /push/subscriptions/remove` `{ endpoint }`. Browsers that drop a subscription are forgotten on the next send.

### Catalog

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
- `GET /api/v1/health`: `{ status: 'ok', cache: 'up' | 'down', cacheStore: 'redis' | 'memory', database: 'up' | 'down' | 'off' }`. `cacheStore` is `memory` when no `REDIS_URL` is set; `database` is `off` without `DATABASE_URL`.

Ids fit the app's 40-character limit: `tmm_` and `tmt_` with a TMDB id for films and shows, `mba_` with a release group id for albums, `mbt_` with a recording id for tracks.

## How it behaves

- **Caching:** searches are kept for 6 hours (10 minutes when nothing was found) and TMDB title details for 7 days, under keys like `search:tmdb:movie:<hash>` and `tmdb:movie:<id>:details`. If Redis is down, searches still work, just without the cache, and the server logs it once.
- **MusicBrainz limits:** MusicBrainz allows one request a second. The service keeps to that, and when more than a few calls are waiting it reports MusicBrainz as busy for that search instead of making people wait. When MusicBrainz answers 502, 503 or 504 it tries once more a second later; if that fails too, searches skip MusicBrainz for a minute and use iTunes.
- **Logging:** JSON lines with a request id. A safe `x-request-id` header is reused and echoed back; otherwise one is made. The TMDB token, auth headers, tokens and passwords are redacted.
- **Data:** every table has `created_at` and `updated_at`; people, entries, playlists, groups and notes are soft deleted (`deleted_at`). Schema changes are TypeORM migrations in `src/database/migrations`; `synchronize` is never on.
- **Errors:** validation problems are 400 `VALIDATION_FAILED` with `details` as `{ field: message }`. Unknown errors are 500 `INTERNAL_ERROR`, logged with their stack and not shown to callers.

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
npm run migration:run       # apply pending migrations (reads .env)
npm run migration:revert    # undo the last one
npm run migration:generate -- src/database/migrations/AddSomething   # after changing an entity; then list it in migrations/index.ts
npm run seed -- --essential # reference data for every environment (none yet)
npm run seed -- --demo      # made-up data for local work; replaces the last demo seed; refused in production
```

The tests fake TMDB and MusicBrainz and use an in-memory cache, so they run anywhere. The account tests need a throwaway Postgres database, which they wipe: `TEST_DATABASE_URL=postgres://localhost/mfw_test npm test`. Without it they are skipped.
