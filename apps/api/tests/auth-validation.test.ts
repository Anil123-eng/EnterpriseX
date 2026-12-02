/**
 * JWT Secret Validation Tests
 *
 * Tests validateJwtSecret for:
 * - Missing secret (undefined/empty)
 * - Weak secret (below minimum length)
 * - Placeholder secret (known weak values)
 * - Valid secret (passes validation)
 * - Production vs development behavior
 */

// Set JWT_SECRET before importing auth module (module-level code validates it)
process.env.JWT_SECRET = 'test-secret-key-that-is-at-least-32-chars-long!!!';

import { validateJwtSecret, JWT_SECRET_MIN_LENGTH } from '../src/lib/auth';

const origEnv = process.env.NODE_ENV;

afterEach(() => {
  process.env.NODE_ENV = origEnv;
});

describe('validateJwtSecret', () => {
  it('rejects undefined secret', () => {
    expect(() => validateJwtSecret(undefined, false)).toThrow(/JWT_SECRET must be set/);
  });

  it('rejects empty string secret', () => {
    expect(() => validateJwtSecret('', false)).toThrow(/JWT_SECRET must be set/);
  });

  it('rejects whitespace-only secret', () => {
    expect(() => validateJwtSecret('   ', false)).toThrow(/JWT_SECRET must be set/);
  });

  it('rejects known placeholder secrets', () => {
    const placeholders = [
      'change-me',
      'change-me-in-production',
      'dev-secret',
      'dev-secret-do-not-use-in-production',
      'your-secret-key',
      'secret',
      'password',
      'default',
    ];
    for (const p of placeholders) {
      expect(() => validateJwtSecret(p, false)).toThrow(/placeholder/);
    }
  });

  it('rejects placeholder secrets case-insensitively', () => {
    expect(() => validateJwtSecret('CHANGE-ME', false)).toThrow(/placeholder/);
    expect(() => validateJwtSecret('Secret', false)).toThrow(/placeholder/);
  });

  it('rejects secret below minimum length', () => {
    const shortSecret = 'a'.repeat(JWT_SECRET_MIN_LENGTH - 1);
    expect(() => validateJwtSecret(shortSecret, false)).toThrow(
      new RegExp(`at least ${JWT_SECRET_MIN_LENGTH} characters`),
    );
  });

  it('accepts secret at exactly minimum length', () => {
    const validSecret = 'a'.repeat(JWT_SECRET_MIN_LENGTH);
    expect(() => validateJwtSecret(validSecret, false)).not.toThrow();
  });

  it('accepts secret above minimum length', () => {
    const validSecret = 'a'.repeat(JWT_SECRET_MIN_LENGTH + 10);
    expect(() => validateJwtSecret(validSecret, false)).not.toThrow();
  });

  it('rejects weak secret in production', () => {
    process.env.NODE_ENV = 'production';
    expect(() => validateJwtSecret('short', true)).toThrow();
  });

  it('rejects placeholder secret in production', () => {
    process.env.NODE_ENV = 'production';
    expect(() => validateJwtSecret('change-me', true)).toThrow(/placeholder/);
  });

  it('rejects missing secret in production', () => {
    process.env.NODE_ENV = 'production';
    expect(() => validateJwtSecret(undefined, true)).toThrow(/must be set/);
  });

  it('accepts strong secret in production', () => {
    process.env.NODE_ENV = 'production';
    const validSecret = 'a'.repeat(JWT_SECRET_MIN_LENGTH + 5);
    expect(() => validateJwtSecret(validSecret, true)).not.toThrow();
  });

  it('exports JWT_SECRET_MIN_LENGTH constant', () => {
    expect(JWT_SECRET_MIN_LENGTH).toBeGreaterThanOrEqual(32);
  });
});
