# My Fav to Watch

A library of the films, shows, albums and tracks you've watched and listened to, with a public profile, shared playlists and groups, and invite codes or QR codes to join friends.

Built with Expo (React Native), so one codebase runs on iOS, Android and the web.

## Run it

```bash
npm install          # also re-applies the small library patch in patches/
npx expo start       # then press w for web, i for iOS, a for Android
```

Other scripts:

```bash
npm run typecheck      # tsc --noEmit
npm test               # Jest + React Native Testing Library
npm run build:web      # static web export in dist/
npm run build:preview  # dist/ made to work from a sub-path, in preview/
```

## What's real and what's mocked

The app talks to a REST API at `/api/v1` with the `{ data, meta, error }` envelope, through one axios instance and TanStack Query (`useApiRequest`, `useApiMutation`, keys in `src/api/query-keys.ts`).

There is no backend yet. With `EXPO_PUBLIC_API_URL` empty, an axios adapter in `src/api/mock/` answers every request from an in-memory database that is saved to AsyncStorage. It validates input, returns field errors, enforces membership and ownership, and seeds demo friends, playlists and groups. Set `EXPO_PUBLIC_API_URL` (see `.env.example`) and the same hooks hit a real NestJS server instead. The mock routes in `src/api/mock/routes.ts` are the contract that server needs to meet.

Catalog search tries three places in order:

1. The catalog API in `server/` (TMDB and MusicBrainz), when `EXPO_PUBLIC_CATALOG_API_URL` is set, for example `http://localhost:3001/api/v1`. See `server/README.md` to run it. Results show real posters and covers, with the generated art as a fallback while they load.
2. The live catalog in the preview page's own database, when the page provides one.
3. The catalog built into the app.

Search has a Filters panel: a decade or an exact year, a genre that fits the chosen kind, and a country of origin. Filters work without typing on the live and built-in catalogs. The catalog API needs at least two typed characters and applies the filters to what it finds.

Demo invite codes: `FRDY-MVIE` (Maya's Friday movie night playlist) and `AFRO-CRCL` (a group). The join sheet offers them as chips while the mock API is on.

Signing out in the demo also resets the demo data, so you can go through onboarding again.

## Where things live

```
src/app/            routes (Expo Router): (onboarding), (tabs), playlist, group, u/[handle], sheets/*
src/api/            axios client, interceptors (auth header, 401 refresh-retry), query client, keys, mock API, catalog API client
server/             NestJS catalog API over TMDB and MusicBrainz, with Redis caching (its own package)
src/hooks/          useApiRequest, useApiMutation, and the per-resource hooks in hooks/api
src/context/        auth, onboarding draft, sheets (confirm and notify as bottom sheets)
src/components/     ui, form (Formik + Yup, FormField), layout, media, illustrations, navigation
src/features/       schemas and helpers per feature (invite links and QR parsing, onboarding, library)
src/theme/          colors, gradients and mesh palettes, spacing, sizes, typography, layout, containers
src/navigation/     react-native-screen-transitions presets (push, rise, sheet)
```

Routes are the one place with default exports, because Expo Router requires them. Everything else uses named exports.

Navigation uses `react-native-screen-transitions` (`BlankStack` from its Expo Router entry). Every modal, dialog, blocking alert and notification is a bottom sheet route under `src/app/sheets/`, with liquid glass on iOS (`expo-glass-effect`) and a blurred glass fallback elsewhere.

## Workarounds to know about

- `patches/react-native-screen-transitions+4.2.0.patch`: the stack could crash when a sheet closed, because a screen re-rendered after its route was removed. The patch keeps the last scene for that render. It also stops old style observers on web when a screen's visibility changes, because react-native-web drops ref cleanups and the old and new observers would fight forever, freezing the page. On web it also sets a screen's `pointerEvents` as a plain prop, because Reanimated web never wrote the animated value to the DOM and every screen stayed untouchable. It is applied by `postinstall`.
- `metro.config.js` and `src/shims/worklets-web.ts`: on web, `react-native-screen-transitions` calls `runOnUISync`, which `react-native-worklets` doesn't support there. The shim runs the function in place, which is what web does anyway.
- `babel.config.js`: on web, the worklets Babel plugin turns two mutually recursive functions in that library's `bounds/internals/links.js` into code that throws at startup. The config skips the plugin for that one file on web. It only touches shared-element bounds, which this app doesn't use.

Worth upstreaming all three to the library when there's time.

## Not done yet

- A real NestJS + Postgres + Redis backend for accounts, libraries, playlists and groups (the mock API marks the contract). Catalog search has its own service in `server/`.
- Push notifications. In-app notifications are there, as sheets and a notifications list.
- QR scanning needs a camera, so it works on a phone and in a normal browser tab, not inside sandboxed previews.
