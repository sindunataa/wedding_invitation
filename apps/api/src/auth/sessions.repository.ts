import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, lte, ne } from 'drizzle-orm';
import { type Database, DRIZZLE } from '../database/database.tokens';
import { type SessionRecord, sessions, type UserRecord, users } from '../database/schema';

export interface NewSession {
  id: string;
  userId: string;
  expiresAt: Date;
  userAgent?: string | null;
  ip?: string | null;
}

@Injectable()
export class SessionsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async create(data: NewSession): Promise<void> {
    await this.db.insert(sessions).values(data);
  }

  /** The session with its user, if it exists and has not expired at `now`. */
  async findActive(
    id: string,
    now: Date,
  ): Promise<{ session: SessionRecord; user: UserRecord } | undefined> {
    const [row] = await this.db
      .select({ session: sessions, user: users })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.id, id), gt(sessions.expiresAt, now)))
      .limit(1);
    return row;
  }

  async extend(id: string, expiresAt: Date, lastSeenAt: Date): Promise<void> {
    await this.db.update(sessions).set({ expiresAt, lastSeenAt }).where(eq(sessions.id, id));
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.id, id));
  }

  /** Logs the user out everywhere, optionally keeping one session (the current device). */
  async deleteAllForUser(userId: string, exceptId?: string): Promise<void> {
    await this.db
      .delete(sessions)
      .where(and(eq(sessions.userId, userId), exceptId ? ne(sessions.id, exceptId) : undefined));
  }

  async deleteExpired(now: Date): Promise<void> {
    await this.db.delete(sessions).where(lte(sessions.expiresAt, now));
  }
}
