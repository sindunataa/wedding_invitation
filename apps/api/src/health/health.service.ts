import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DESIGN_SCHEMA_VERSION } from '@wedding/design-schema';
import type { ComponentCheck, HealthResponse } from '@wedding/types';
import { sql } from 'drizzle-orm';
import type { Env } from '../config/env';
import { type Database, DRIZZLE } from '../database/database.tokens';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);
  private readonly startedAt = Date.now();

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {}

  async check(): Promise<HealthResponse> {
    const database = await this.checkDatabase();
    return {
      status: database.status === 'up' ? 'ok' : 'degraded',
      service: 'api',
      version: process.env.npm_package_version ?? '0.0.0',
      designSchemaVersion: DESIGN_SCHEMA_VERSION,
      time: new Date().toISOString(),
      uptimeSeconds: Math.round((Date.now() - this.startedAt) / 1000),
      checks: { database },
    };
  }

  private async checkDatabase(): Promise<ComponentCheck> {
    const started = performance.now();
    try {
      await this.db.execute(sql`select 1`);
      return { status: 'up', latencyMs: Math.round(performance.now() - started) };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Database check failed: ${message}`);
      const isProduction = this.config.get('NODE_ENV', { infer: true }) === 'production';
      return isProduction ? { status: 'down' } : { status: 'down', error: message };
    }
  }
}
