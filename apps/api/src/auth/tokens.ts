import { createHash, randomBytes } from 'node:crypto';

/** 256-bit random token, URL-safe (43 characters). */
export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

/** What we store instead of the token: a database leak does not give working sessions or links. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
