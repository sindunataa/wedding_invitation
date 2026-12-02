import { randomBytes } from 'node:crypto';

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
export const GUEST_TOKEN = /^[0-9A-Za-z]{10}$/;

/** 10 base62 characters (~59 bits): short enough for WhatsApp, impractical to guess. */
export function generateGuestToken(): string {
  const bytes = randomBytes(10);
  let token = '';
  for (const byte of bytes) token += ALPHABET[byte % 62];
  return token;
}

/** Crockford base32: no I, L, O, U, so a code read aloud or typed is hard to get wrong. */
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** 12 characters (60 bits) for the check-in QR; 256 is a multiple of 32, so no modulo bias. */
export function generateCheckinCode(): string {
  let code = '';
  for (const byte of randomBytes(12)) code += CROCKFORD[byte % 32];
  return code;
}
