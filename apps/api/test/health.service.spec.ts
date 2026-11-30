import { describe, expect, it, vi } from 'vitest';
import { HealthService } from '../src/health/health.service';

function makeService(opts: { dbError?: Error; nodeEnv?: string } = {}) {
  const db = {
    execute: opts.dbError
      ? vi.fn().mockRejectedValue(opts.dbError)
      : vi.fn().mockResolvedValue({ rows: [{ '?column?': 1 }] }),
  };
  const config = { get: vi.fn().mockReturnValue(opts.nodeEnv ?? 'development') };
  return new HealthService(db as any, config as any);
}

describe('HealthService', () => {
  it('reports ok when the database answers', async () => {
    const result = await makeService().check();
    expect(result.status).toBe('ok');
    expect(result.service).toBe('api');
    expect(result.designSchemaVersion).toBe(1);
    expect(result.checks.database.status).toBe('up');
    expect(result.checks.database.latencyMs).toBeGreaterThanOrEqual(0);
    expect(result.checks.database.error).toBeUndefined();
  });

  it('reports degraded with the reason outside production', async () => {
    const result = await makeService({ dbError: new Error('password authentication failed') }).check();
    expect(result.status).toBe('degraded');
    expect(result.checks.database).toEqual({
      status: 'down',
      error: 'password authentication failed',
    });
  });

  it('hides the reason in production', async () => {
    const result = await makeService({
      dbError: new Error('connect ECONNREFUSED 10.0.0.5:5432'),
      nodeEnv: 'production',
    }).check();
    expect(result.checks.database).toEqual({ status: 'down' });
  });
});
