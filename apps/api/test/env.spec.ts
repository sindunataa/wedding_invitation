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
      STORAGE_DRIVER: 'local',
      STORAGE_LOCAL_DIR: 'storage',
      ASSET_PUBLIC_URL: 'http://localhost:3001/files',
      S3_REGION: 'auto',
      ADMIN_EMAILS: [],
      APP_NAME: 'Undangan Studio',
      MAIL_FROM: 'Undangan Studio <no-reply@localhost>',
      MIDTRANS_IS_PRODUCTION: false,
    });
  });

  it('reads the admin list and checks the SMTP URL', () => {
    expect(validateEnv({ DATABASE_URL, ADMIN_EMAILS: ' Owner@Example.com, ,ops@example.com' }).ADMIN_EMAILS).toEqual([
      'owner@example.com',
      'ops@example.com',
    ]);
    expect(validateEnv({ DATABASE_URL, SMTP_URL: 'smtps://u:p@smtp.example.com:465' }).SMTP_URL).toBe(
      'smtps://u:p@smtp.example.com:465',
    );
    expect(() => validateEnv({ DATABASE_URL, SMTP_URL: 'http://smtp.example.com' })).toThrowError(/SMTP_URL/);
  });

  it('refuses a Sandbox Midtrans key with production switched on', () => {
    expect(() => validateEnv({ DATABASE_URL, MIDTRANS_SERVER_KEY: 'SB-Mid-server-x', MIDTRANS_IS_PRODUCTION: 'true' })).toThrowError(
      /MIDTRANS_SERVER_KEY: is a Sandbox key/,
    );
    expect(validateEnv({ DATABASE_URL, MIDTRANS_SERVER_KEY: 'Mid-server-x' }).MIDTRANS_IS_PRODUCTION).toBe(false);
    expect(validateEnv({ DATABASE_URL, MIDTRANS_SERVER_KEY: 'Mid-server-x', MIDTRANS_IS_PRODUCTION: 'true' }).MIDTRANS_IS_PRODUCTION).toBe(true);
  });

  it('requires the S3 settings only for the s3 driver', () => {
    expect(() => validateEnv({ DATABASE_URL, STORAGE_DRIVER: 's3', S3_BUCKET: '' })).toThrowError(
      /S3_ENDPOINT[\s\S]*S3_BUCKET[\s\S]*S3_ACCESS_KEY_ID/,
    );
    expect(
      validateEnv({
        DATABASE_URL,
        STORAGE_DRIVER: 's3',
        S3_ENDPOINT: 'https://acc.r2.cloudflarestorage.com',
        S3_BUCKET: 'undangan',
        S3_ACCESS_KEY_ID: 'key',
        S3_SECRET_ACCESS_KEY: 'secret',
      }).S3_BUCKET,
    ).toBe('undangan');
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
