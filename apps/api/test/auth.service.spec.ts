import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AuthService,
  PASSWORD_RESET_TTL_MS,
  SESSION_RENEW_AFTER_MS,
  SESSION_TTL_MS,
} from '../src/auth/auth.service';
import type { NewSession } from '../src/auth/sessions.repository';
import { hashToken } from '../src/auth/tokens';
import type { SessionRecord, UserRecord } from '../src/database/schema';
import type { PasswordResetMail } from '../src/mail/mailer';

// ---------- in-memory fakes with the same surface as the Drizzle repositories ----------

class FakeUsers {
  rows = new Map<string, UserRecord>();
  async findById(id: string) {
    return this.rows.get(id);
  }
  async findByEmail(email: string) {
    return [...this.rows.values()].find((u) => u.email === email);
  }
  async create(data: { email: string; name: string; passwordHash: string }) {
    if (await this.findByEmail(data.email)) return undefined;
    const now = new Date();
    const user: UserRecord = { id: randomUUID(), emailVerifiedAt: null, createdAt: now, updatedAt: now, ...data };
    this.rows.set(user.id, user);
    return user;
  }
  async updateName(id: string, name: string) {
    const user = this.rows.get(id);
    if (user) user.name = name;
    return user;
  }
  async updatePasswordHash(id: string, passwordHash: string) {
    const user = this.rows.get(id);
    if (user) user.passwordHash = passwordHash;
  }
}

class FakeSessions {
  rows = new Map<string, SessionRecord>();
  constructor(private readonly users: FakeUsers) {}
  async create(data: NewSession) {
    const now = new Date();
    this.rows.set(data.id, {
      lastSeenAt: now,
      createdAt: now,
      userAgent: null,
      ip: null,
      ...data,
    } as SessionRecord);
  }
  async findActive(id: string, now: Date) {
    const session = this.rows.get(id);
    if (!session || session.expiresAt <= now) return undefined;
    const user = this.users.rows.get(session.userId);
    return user ? { session, user } : undefined;
  }
  async extend(id: string, expiresAt: Date, lastSeenAt: Date) {
    const session = this.rows.get(id);
    if (session) Object.assign(session, { expiresAt, lastSeenAt });
  }
  async delete(id: string) {
    this.rows.delete(id);
  }
  async deleteAllForUser(userId: string, exceptId?: string) {
    for (const [id, s] of this.rows) {
      if (s.userId === userId && id !== exceptId) this.rows.delete(id);
    }
  }
  forUser(userId: string) {
    return [...this.rows.values()].filter((s) => s.userId === userId);
  }
}

class FakeResets {
  rows = new Map<string, { id: string; userId: string; expiresAt: Date; usedAt: Date | null }>();
  async create(data: { id: string; userId: string; expiresAt: Date }) {
    this.rows.set(data.id, { ...data, usedAt: null });
  }
  async deleteUnusedForUser(userId: string) {
    for (const [id, r] of this.rows) {
      if (r.userId === userId && !r.usedAt) this.rows.delete(id);
    }
  }
  async consume(id: string, now: Date) {
    const row = this.rows.get(id);
    if (!row || row.usedAt || row.expiresAt <= now) return undefined;
    row.usedAt = now;
    return row.userId;
  }
}

/** Fast stand-in for argon2; the real one is covered in password.service.spec.ts. */
const fakePasswords = {
  hash: vi.fn(async (pw: string) => `hashed:${pw}`),
  verify: vi.fn(async (hash: string, pw: string) => hash === `hashed:${pw}`),
  verifyDummy: vi.fn(async () => false as const),
};

function setup() {
  const users = new FakeUsers();
  const sessions = new FakeSessions(users);
  const resets = new FakeResets();
  const sent: PasswordResetMail[] = [];
  const mailer = {
    sendPasswordReset: vi.fn(async (m: PasswordResetMail) => void sent.push(m)),
    sendPaymentReceipt: vi.fn(async () => undefined),
  };
  const config = { get: vi.fn((key: string) => (key === 'WEB_ORIGIN' ? 'http://localhost:3000' : undefined)) };
  const service = new AuthService(
    users as any,
    sessions as any,
    resets as any,
    fakePasswords as any,
    mailer,
    config as any,
  );
  return { service, users, sessions, resets, sent };
}

const meta = { userAgent: 'vitest', ip: '127.0.0.1' };
const rizky = { name: 'Rizky', email: 'rizky@example.com', password: 'rahasia123' };

function tokenFrom(mail: PasswordResetMail): string {
  return new URL(mail.resetUrl).searchParams.get('token')!;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-01T08:00:00Z'));
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('register', () => {
  it('creates the user with a hashed password and starts a session', async () => {
    const { service, users, sessions } = setup();
    const result = await service.register(rizky, meta);

    expect(result.user.passwordHash).toBe('hashed:rahasia123');
    expect(users.rows.size).toBe(1);
    expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(result.expiresAt.getTime()).toBe(Date.now() + SESSION_TTL_MS);

    // Only the hash of the token is stored.
    const stored = sessions.rows.get(hashToken(result.token));
    expect(stored).toMatchObject({ userId: result.user.id, userAgent: 'vitest', ip: '127.0.0.1' });
    expect(sessions.rows.has(result.token)).toBe(false);
  });

  it('rejects an email that is already registered', async () => {
    const { service } = setup();
    await service.register(rizky, meta);
    await expect(service.register({ ...rizky, name: 'Lain' }, meta)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});

describe('login', () => {
  it('starts a new session with the right password', async () => {
    const { service, sessions } = setup();
    const { user } = await service.register(rizky, meta);
    const result = await service.login({ email: rizky.email, password: rizky.password }, meta);
    expect(result.user.id).toBe(user.id);
    expect(sessions.forUser(user.id)).toHaveLength(2);
  });

  it('rejects a wrong password', async () => {
    const { service } = setup();
    await service.register(rizky, meta);
    await expect(service.login({ email: rizky.email, password: 'salah12345' }, meta)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects an unknown email after spending the same hashing time', async () => {
    const { service } = setup();
    await expect(service.login({ email: 'siapa@example.com', password: 'apa saja' }, meta)).rejects.toThrow(
      'Email atau password salah',
    );
    expect(fakePasswords.verifyDummy).toHaveBeenCalledOnce();
  });
});

describe('validateSession', () => {
  it('returns the user for a valid token and null after logout', async () => {
    const { service } = setup();
    const { token, user } = await service.register(rizky, meta);

    const valid = await service.validateSession(token);
    expect(valid?.user.id).toBe(user.id);
    expect(valid?.renewedExpiresAt).toBeUndefined();

    await service.logout(token);
    expect(await service.validateSession(token)).toBeNull();
  });

  it('returns null for an unknown token', async () => {
    const { service } = setup();
    expect(await service.validateSession('x'.repeat(43))).toBeNull();
  });

  it('returns null once the session has expired', async () => {
    const { service } = setup();
    const { token } = await service.register(rizky, meta);
    vi.advanceTimersByTime(SESSION_TTL_MS + 1);
    expect(await service.validateSession(token)).toBeNull();
  });

  it('slides the expiry forward when used after a day', async () => {
    const { service, sessions } = setup();
    const { token } = await service.register(rizky, meta);
    vi.advanceTimersByTime(SESSION_RENEW_AFTER_MS);

    const result = await service.validateSession(token);
    const expected = Date.now() + SESSION_TTL_MS;
    expect(result?.renewedExpiresAt?.getTime()).toBe(expected);
    expect(sessions.rows.get(hashToken(token))?.expiresAt.getTime()).toBe(expected);
  });
});

describe('password reset', () => {
  it('does nothing for an unknown email', async () => {
    const { service, sent, resets } = setup();
    await service.forgotPassword('siapa@example.com');
    expect(sent).toHaveLength(0);
    expect(resets.rows.size).toBe(0);
  });

  it('emails a one-time link, sets the new password and logs out everywhere', async () => {
    const { service, sent, users, sessions } = setup();
    const { user } = await service.register(rizky, meta);
    await service.login({ email: rizky.email, password: rizky.password }, meta);

    await service.forgotPassword(rizky.email);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: rizky.email, name: 'Rizky', expiresInMinutes: 60 });
    expect(sent[0]!.resetUrl).toMatch(/^http:\/\/localhost:3000\/reset-password\?token=/);

    const token = tokenFrom(sent[0]!);
    await service.resetPassword(token, 'passwordBaru1');
    expect(users.rows.get(user.id)?.passwordHash).toBe('hashed:passwordBaru1');
    expect(sessions.forUser(user.id)).toHaveLength(0);

    // Same link again: refused.
    await expect(service.resetPassword(token, 'lainLagi123')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('invalidates the previous link when a new one is requested', async () => {
    const { service, sent } = setup();
    await service.register(rizky, meta);
    await service.forgotPassword(rizky.email);
    await service.forgotPassword(rizky.email);

    await expect(service.resetPassword(tokenFrom(sent[0]!), 'passwordBaru1')).rejects.toThrow(
      'tidak valid atau sudah kedaluwarsa',
    );
    await expect(service.resetPassword(tokenFrom(sent[1]!), 'passwordBaru1')).resolves.toBeUndefined();
  });

  it('refuses an expired link', async () => {
    const { service, sent } = setup();
    await service.register(rizky, meta);
    await service.forgotPassword(rizky.email);
    vi.advanceTimersByTime(PASSWORD_RESET_TTL_MS + 1);
    await expect(service.resetPassword(tokenFrom(sent[0]!), 'passwordBaru1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});

describe('changePassword', () => {
  it('requires the current password', async () => {
    const { service, users } = setup();
    const { user } = await service.register(rizky, meta);
    await expect(
      service.changePassword(user, 'sid', { currentPassword: 'salah', newPassword: 'passwordBaru1' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(users.rows.get(user.id)?.passwordHash).toBe('hashed:rahasia123');
  });

  it('keeps only the current session', async () => {
    const { service, sessions, users } = setup();
    const first = await service.register(rizky, meta);
    await service.login({ email: rizky.email, password: rizky.password }, meta);
    const currentId = hashToken(first.token);

    await service.changePassword(first.user, currentId, {
      currentPassword: 'rahasia123',
      newPassword: 'passwordBaru1',
    });

    expect(users.rows.get(first.user.id)?.passwordHash).toBe('hashed:passwordBaru1');
    expect(sessions.forUser(first.user.id).map((s) => s.id)).toEqual([currentId]);
  });
});
