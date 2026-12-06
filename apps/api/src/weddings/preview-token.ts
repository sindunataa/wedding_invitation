import { randomBytes } from 'node:crypto';

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
export const PREVIEW_TOKEN = /^[0-9A-Za-z]{16}$/;

/** 16 base62 characters (~95 bits) for /pratinjau/<token>. */
export function generatePreviewToken(): string {
  let token = '';
  for (const byte of randomBytes(16)) token += ALPHABET[byte % 62];
  return token;
}
