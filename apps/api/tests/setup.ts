// Test setup: configure required environment variables before any module loads.
// JWT_SECRET must be a strong value (min 32 chars) because auth.ts validates it at import time.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-key-that-is-at-least-32-chars-long!!!';
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://enterprisex:enterprisex@localhost:5433/enterprisex';
