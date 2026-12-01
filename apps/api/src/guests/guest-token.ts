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
