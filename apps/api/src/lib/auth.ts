import jwt, { SignOptions } from 'jsonwebtoken';

export interface JWTPayload {
  userId: string;
  email: string;
  roles: string[];
}

// Known placeholder/weak secret values that must never be used.
const PLACEHOLDER_SECRETS = new Set([
  'change-me',
  'change-me-in-production',
  'dev-secret',
  'dev-secret-do-not-use-in-production',
  'your-secret-key',
  'secret',
  'password',
  'default',
  'changeme',
]);

// Minimum secret length. 32 characters provides ~192 bits of entropy
// when drawn from a standard alphanumeric character set.
export const JWT_SECRET_MIN_LENGTH = 32;

/**
 * Validate a JWT secret value.
 *
 * Throws if the secret is missing, empty, a known placeholder, or below
 * the minimum length. In production this is a hard failure; in development
 * it also throws so that developers are forced to configure a real secret
 * in .env rather than relying on an insecure fallback.
 *
 * @param secret - The raw JWT_SECRET environment variable value.
 * @param isProduction - Whether the app is running in production.
 * @returns The trimmed, validated secret.
 * @throws Error if the secret is missing, weak, or a placeholder.
 */
export function validateJwtSecret(secret: string | undefined, isProduction: boolean): string {
  if (!secret || secret.trim().length === 0) {
    throw new Error(
      'JWT_SECRET must be set. Provide a strong, randomly generated value ' +
        '(minimum 32 characters) in your environment or .env file.',
    );
  }

  const trimmed = secret.trim();

  if (PLACEHOLDER_SECRETS.has(trimmed.toLowerCase())) {
    throw new Error(
      'JWT_SECRET appears to be a placeholder value. Use a strong, randomly ' +
        'generated secret. Set JWT_SECRET in .env to a value at least ' +
        JWT_SECRET_MIN_LENGTH + ' characters long.',
    );
  }

  if (trimmed.length < JWT_SECRET_MIN_LENGTH) {
    throw new Error(
      `JWT_SECRET must be at least ${JWT_SECRET_MIN_LENGTH} characters long ` +
        `(currently ${trimmed.length}). Set JWT_SECRET in .env to a strong value.`,
    );
  }

  return trimmed;
}

function loadSecret(name: string): string {
  const value = process.env[name];
  const isProduction = process.env.NODE_ENV === 'production';
  return validateJwtSecret(value, isProduction);
}

const ACCESS_SECRET = loadSecret('JWT_SECRET');
const REFRESH_SECRET = loadSecret('JWT_SECRET');
const ACCESS_TTL = (process.env.JWT_ACCESS_TTL || '15m') as SignOptions['expiresIn'];
const REFRESH_TTL = (process.env.JWT_REFRESH_TTL || '7d') as SignOptions['expiresIn'];

export function generateAccessToken(payload: JWTPayload): string {
  return jwt.sign(payload, ACCESS_SECRET, { expiresIn: ACCESS_TTL, subject: payload.userId });
}

export function generateRefreshToken(payload: JWTPayload): string {
  return jwt.sign(payload, REFRESH_SECRET, { expiresIn: REFRESH_TTL, subject: payload.userId });
}

export function verifyAccessToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, ACCESS_SECRET) as JWTPayload;
  } catch {
    return null;
  }
}

export function verifyRefreshToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, REFRESH_SECRET) as JWTPayload;
  } catch {
    return null;
  }
}
