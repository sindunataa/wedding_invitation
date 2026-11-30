import { describe, expect, it } from 'vitest';
import { PasswordService } from '../src/auth/password.service';
import { generateToken, hashToken } from '../src/auth/tokens';

describe('PasswordService (real argon2id)', () => {
  const passwords = new PasswordService();

  it('hashes with argon2id and verifies', async () => {
    const hash = await passwords.hash('rahasia123');
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(await passwords.verify(hash, 'rahasia123')).toBe(true);
    expect(await passwords.verify(hash, 'rahasia124')).toBe(false);
  });

  it('treats a malformed hash as a failed match instead of throwing', async () => {
    expect(await passwords.verify('not-a-hash', 'rahasia123')).toBe(false);
  });

  it('verifyDummy always fails', async () => {
    expect(await passwords.verifyDummy('apa saja')).toBe(false);
  });
});

describe('tokens', () => {
  it('generates distinct 43-char URL-safe tokens', () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
  });

  it('hashes deterministically to 64 hex chars', () => {
    expect(hashToken('abc')).toBe(hashToken('abc'));
    expect(hashToken('abc')).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken('abc')).not.toBe(hashToken('abd'));
  });
});
