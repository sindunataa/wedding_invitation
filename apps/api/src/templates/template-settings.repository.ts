import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { type Database, DRIZZLE } from '../database/database.tokens';
import { type TemplateSettingRecord, templateSettings } from '../database/schema';

/** Which built-in templates the admin switched off (see templateSettings). */
@Injectable()
export class TemplateSettingsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async list(): Promise<TemplateSettingRecord[]> {
    return this.db.select().from(templateSettings);
  }

  async inactiveIds(): Promise<Set<string>> {
    const rows = await this.db
      .select({ templateId: templateSettings.templateId })
      .from(templateSettings)
      .where(eq(templateSettings.isActive, false));
    return new Set(rows.map((r) => r.templateId));
  }

  async isActive(templateId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ isActive: templateSettings.isActive })
      .from(templateSettings)
      .where(eq(templateSettings.templateId, templateId));
    return row?.isActive ?? true;
  }

  async setActive(templateId: string, isActive: boolean, updatedBy: string): Promise<TemplateSettingRecord> {
    const now = new Date();
    const [row] = await this.db
      .insert(templateSettings)
      .values({ templateId, isActive, updatedBy, updatedAt: now })
      .onConflictDoUpdate({ target: templateSettings.templateId, set: { isActive, updatedBy, updatedAt: now } })
      .returning();
    return row!;
  }
}
