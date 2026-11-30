import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { type Database, DRIZZLE } from '../database/database.tokens';
import { type NewUserRecord, type UserRecord, users } from '../database/schema';

@Injectable()
export class UsersRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async findById(id: string): Promise<UserRecord | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return user;
  }

  /** `email` must already be normalized (trimmed, lower-case). */
  async findByEmail(email: string): Promise<UserRecord | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    return user;
  }

  /** Returns undefined when the email is already registered. */
  async create(
    data: Pick<NewUserRecord, 'email' | 'name' | 'passwordHash'>,
  ): Promise<UserRecord | undefined> {
    const [user] = await this.db
      .insert(users)
      .values(data)
      .onConflictDoNothing({ target: users.email })
      .returning();
    return user;
  }

  async updateName(id: string, name: string): Promise<UserRecord | undefined> {
    const [user] = await this.db.update(users).set({ name }).where(eq(users.id, id)).returning();
    return user;
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.db.update(users).set({ passwordHash }).where(eq(users.id, id));
  }
}
