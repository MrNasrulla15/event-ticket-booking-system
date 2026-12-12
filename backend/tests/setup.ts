// Ensure tests run in an isolated test environment and never point to the dev SQLite database.
process.env.NODE_ENV = 'test';
process.env.PORT = process.env.PORT ?? '4001';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'file:./test.db';
process.env.JWT_SECRET =
  process.env.JWT_SECRET ?? 'test-only-jwt-secret-do-not-use-in-production-32chars';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '1h';
process.env.FRONTEND_URL = process.env.FRONTEND_URL ?? 'http://localhost:5173';
