import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { type Database, DRIZZLE } from '../database/database.tokens';
import { templateFavorites } from '../database/schema';

@Injectable()
export class TemplateFavoritesRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async listIds(userId: string): Promise<Set<string>> {
    const rows = await this.db
      .select({ templateId: templateFavorites.templateId })
      .from(templateFavorites)
      .where(eq(templateFavorites.userId, userId));
    return new Set(rows.map((r) => r.templateId));
  }

  async add(userId: string, templateId: string): Promise<void> {
    await this.db.insert(templateFavorites).values({ userId, templateId }).onConflictDoNothing();
  }

  async remove(userId: string, templateId: string): Promise<void> {
    await this.db
      .delete(templateFavorites)
      .where(and(eq(templateFavorites.userId, userId), eq(templateFavorites.templateId, templateId)));
  }
}
