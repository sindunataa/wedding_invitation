import { config } from 'dotenv';
import { defineConfig } from 'drizzle-kit';

// Same lookup order as the API: apps/api/.env first, then the repo root .env.
config({ path: ['.env', '../../.env'], quiet: true });

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error('DATABASE_URL is not set. Copy .env.example to .env at the repo root.');
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema/index.ts',
  out: './drizzle',
  dbCredentials: { url },
  casing: 'snake_case',
  strict: true,
  verbose: true,
});
