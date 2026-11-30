import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { type Database, DRIZZLE } from '../database/database.tokens';
import { passwordResetTokens } from '../database/schema';

@Injectable()
export class PasswordResetRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async create(data: { id: string; userId: string; expiresAt: Date }): Promise<void> {
    await this.db.insert(passwordResetTokens).values(data);
  }

  /** Invalidates earlier links when a new one is requested. */
  async deleteUnusedForUser(userId: string): Promise<void> {
    await this.db
      .delete(passwordResetTokens)
      .where(and(eq(passwordResetTokens.userId, userId), isNull(passwordResetTokens.usedAt)));
  }

  /**
   * Marks the token used in one statement (so it cannot be used twice concurrently) and returns
   * its user id, or undefined when the token is unknown, already used or expired.
   */
  async consume(id: string, now: Date): Promise<string | undefined> {
    const [row] = await this.db
      .update(passwordResetTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(passwordResetTokens.id, id),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, now),
        ),
      )
      .returning({ userId: passwordResetTokens.userId });
    return row?.userId;
  }
}
