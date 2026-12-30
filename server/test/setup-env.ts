// Values the API tests boot with. Outbound HTTP and Redis are replaced in each test.
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'fatal';
process.env.TMDB_READ_ACCESS_TOKEN = 'test-token-0123456789abcdef';
process.env.MUSICBRAINZ_USER_AGENT = 'MyFavToWatchTest/0.1 ( tests@example.invalid )';
process.env.REDIS_URL = 'redis://127.0.0.1:6399';
// Two web addresses, so passkeys can be checked on each.
process.env.CORS_ORIGINS = 'http://localhost:8081,https://second.example.test';

// The schedule sweep route and web push are on in tests. These VAPID keys are a throwaway pair for tests only.
process.env.CRON_SECRET = 'test-cron-secret-0123456789';
process.env.VAPID_PUBLIC_KEY =
  'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U';
process.env.VAPID_PRIVATE_KEY = 'UUxI4O8-FbRouAevSmBQ6o18hgE4nSG3qwvJTfKc-ls';
process.env.VAPID_SUBJECT = 'mailto:tests@example.invalid';

// Set TEST_DATABASE_URL (a throwaway Postgres database; the tests wipe it) to run the account tests.
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  process.env.DATABASE_SSL = 'off';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough-0123';
}
