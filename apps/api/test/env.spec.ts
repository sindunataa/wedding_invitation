import { describe, expect, it } from 'vitest';
import { validateEnv } from '../src/config/env';

const DATABASE_URL = 'postgres://postgres:secret@localhost:5433/wedding_dev';

describe('validateEnv', () => {
  it('fills defaults and coerces the port', () => {
    expect(validateEnv({ DATABASE_URL, API_PORT: '4000' })).toEqual({
      NODE_ENV: 'development',
      API_PORT: 4000,
      WEB_ORIGIN: 'http://localhost:3000',
      DATABASE_URL,
    });
  });

  it('lists every problem in one error', () => {
    expect(() => validateEnv({ API_PORT: 'abc', DATABASE_URL: 'mysql://x' })).toThrowError(
      /API_PORT[\s\S]*DATABASE_URL/,
    );
  });

  it('requires DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrowError(/DATABASE_URL/);
  });
});
