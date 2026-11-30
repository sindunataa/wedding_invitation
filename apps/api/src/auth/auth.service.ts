import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ApiErrorResponse, ChangePasswordInput, LoginInput, RegisterInput } from '@wedding/types';
import type { Env } from '../config/env';
import type { UserRecord } from '../database/schema';
import { MAILER, type Mailer } from '../mail/mailer';
import { UsersRepository } from '../users/users.repository';
import type { RequestMeta } from './auth.types';
import { PasswordResetRepository } from './password-reset.repository';
import { PasswordService } from './password.service';
import { SessionsRepository } from './sessions.repository';
import { generateToken, hashToken } from './tokens';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** Sessions last 30 days and slide forward when used (at most one DB write per day). */
export const SESSION_TTL_MS = 30 * DAY;
export const SESSION_RENEW_AFTER_MS = DAY;
export const PASSWORD_RESET_TTL_MS = 60 * MINUTE;

export interface IssuedSession {
  /** Raw token for the cookie. Never stored. */
  token: string;
  expiresAt: Date;
}

export interface ValidatedSession {
  user: UserRecord;
  sessionId: string;
  /** Set when the session was extended, so the cookie can be refreshed too. */
  renewedExpiresAt?: Date;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly sessions: SessionsRepository,
    private readonly resets: PasswordResetRepository,
    private readonly passwords: PasswordService,
    @Inject(MAILER) private readonly mailer: Mailer,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {}

  async register(
    input: RegisterInput,
    meta: RequestMeta,
  ): Promise<{ user: UserRecord } & IssuedSession> {
    const passwordHash = await this.passwords.hash(input.password);
    const user = await this.users.create({ email: input.email, name: input.name, passwordHash });
    if (!user) {
      const body: ApiErrorResponse = {
        statusCode: 409,
        message: 'Email sudah terdaftar',
        error: 'Conflict',
        errors: [{ path: 'email', message: 'Email sudah terdaftar. Silakan login.' }],
      };
      throw new ConflictException(body);
    }
    return { user, ...(await this.startSession(user.id, meta)) };
  }

  async login(input: LoginInput, meta: RequestMeta): Promise<{ user: UserRecord } & IssuedSession> {
    const user = await this.users.findByEmail(input.email);
    const valid = user
      ? await this.passwords.verify(user.passwordHash, input.password)
      : await this.passwords.verifyDummy(input.password);
    if (!user || !valid) {
      throw new UnauthorizedException('Email atau password salah');
    }
    return { user, ...(await this.startSession(user.id, meta)) };
  }

  /** Resolves a cookie token to its user; null when unknown or expired. */
  async validateSession(token: string): Promise<ValidatedSession | null> {
    const now = new Date();
    const found = await this.sessions.findActive(hashToken(token), now);
    if (!found) {
      return null;
    }
    const result: ValidatedSession = { user: found.user, sessionId: found.session.id };
    if (now.getTime() - found.session.lastSeenAt.getTime() >= SESSION_RENEW_AFTER_MS) {
      result.renewedExpiresAt = new Date(now.getTime() + SESSION_TTL_MS);
      await this.sessions.extend(found.session.id, result.renewedExpiresAt, now);
    }
    return result;
  }

  async logout(token: string): Promise<void> {
    await this.sessions.delete(hashToken(token));
  }

  /**
   * Emails a one-time reset link. Does nothing for unknown emails; the caller answers the same way
   * in both cases so the endpoint cannot be used to discover accounts.
   */
  async forgotPassword(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (!user) {
      return;
    }
    await this.resets.deleteUnusedForUser(user.id);

    const token = generateToken();
    await this.resets.create({
      id: hashToken(token),
      userId: user.id,
      expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
    });

    const resetUrl = new URL('/reset-password', this.config.get('WEB_ORIGIN', { infer: true }));
    resetUrl.searchParams.set('token', token);
    await this.mailer.sendPasswordReset({
      to: user.email,
      name: user.name,
      resetUrl: resetUrl.toString(),
      expiresInMinutes: PASSWORD_RESET_TTL_MS / MINUTE,
    });
  }

  /** Sets a new password from a reset link and logs the user out on every device. */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    const userId = await this.resets.consume(hashToken(token), new Date());
    if (!userId) {
      throw new BadRequestException('Link reset password tidak valid atau sudah kedaluwarsa');
    }
    await this.users.updatePasswordHash(userId, await this.passwords.hash(newPassword));
    await this.sessions.deleteAllForUser(userId);
  }

  /** Changes the password and logs out every other device (the current one stays logged in). */
  async changePassword(
    user: UserRecord,
    currentSessionId: string,
    input: ChangePasswordInput,
  ): Promise<void> {
    if (!(await this.passwords.verify(user.passwordHash, input.currentPassword))) {
      const body: ApiErrorResponse = {
        statusCode: 400,
        message: 'Password saat ini salah',
        error: 'Bad Request',
        errors: [{ path: 'currentPassword', message: 'Password saat ini salah' }],
      };
      throw new BadRequestException(body);
    }
    await this.users.updatePasswordHash(user.id, await this.passwords.hash(input.newPassword));
    await this.sessions.deleteAllForUser(user.id, currentSessionId);
  }

  private async startSession(userId: string, meta: RequestMeta): Promise<IssuedSession> {
    const token = generateToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await this.sessions.create({
      id: hashToken(token),
      userId,
      expiresAt,
      userAgent: meta.userAgent ?? null,
      ip: meta.ip ?? null,
    });
    return { token, expiresAt };
  }
}
