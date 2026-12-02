import jwt, { SignOptions } from 'jsonwebtoken';

export interface JWTPayload {
  userId: string;
  email: string;
  roles: string[];
}

function loadSecret(name: string): string {
  const value = process.env[name];
  const isProduction = process.env.NODE_ENV === 'production';
  if (!value || value === 'change-me' || value === 'change-me-in-production') {
    if (isProduction) {
      throw new Error(`${name} must be set to a strong value in production`);
    }
    return 'dev-secret-do-not-use-in-production';
  }
  return value;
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
