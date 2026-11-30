import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
  /** Origin allowed by CORS (the Nuxt app). */
  WEB_ORIGIN: z.url().default('http://localhost:3000'),
  /** Cookie domain for production, e.g. ".example.com"; empty = current host only. */
  COOKIE_DOMAIN: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || undefined),
  DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\//, 'must be a postgres:// connection string'),
});

export type Env = z.infer<typeof envSchema>;

/** Used by ConfigModule: fails fast at startup with a readable list of problems. */
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(
      `Invalid environment variables:\n${details}\n` +
        'Copy .env.example to .env at the repo root and fill it in.',
    );
  }
  return result.data;
}
