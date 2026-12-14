// Values the API tests boot with. Outbound HTTP and Redis are replaced in each test.
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'fatal';
process.env.TMDB_READ_ACCESS_TOKEN = 'test-token-0123456789abcdef';
process.env.MUSICBRAINZ_USER_AGENT = 'MyFavToWatchTest/0.1 ( tests@example.invalid )';
process.env.REDIS_URL = 'redis://127.0.0.1:6399';
process.env.CORS_ORIGINS = 'http://localhost:8081';
