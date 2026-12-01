import { z } from 'zod';

/** Empty values in .env ("S3_BUCKET=") count as not set. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

export const envSchema = z
  .object({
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

  /** Where uploaded files go: a local folder (development) or S3-compatible storage (R2). */
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  /** Local driver: folder relative to the API's working directory; served at /files. */
  STORAGE_LOCAL_DIR: z.string().min(1).default('storage'),
  /** Base URL files are publicly reachable at (local: the API's /files; R2: the bucket's public/CDN URL). */
  ASSET_PUBLIC_URL: z.url().default('http://localhost:3001/files'),
  S3_ENDPOINT: optional(z.url()),
  S3_REGION: z.string().min(1).default('auto'),
  S3_BUCKET: optional(z.string().min(1)),
  S3_ACCESS_KEY_ID: optional(z.string().min(1)),
  S3_SECRET_ACCESS_KEY: optional(z.string().min(1)),
  })
  .superRefine((env, ctx) => {
    if (env.STORAGE_DRIVER !== 's3') return;
    for (const key of ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'] as const) {
      if (!env[key]) ctx.addIssue({ code: 'custom', path: [key], message: 'required when STORAGE_DRIVER=s3' });
    }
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
