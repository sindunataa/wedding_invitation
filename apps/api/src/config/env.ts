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

  /** Comma-separated emails that may open /admin (orders). Empty = nobody. */
  ADMIN_EMAILS: z
    .string()
    .optional()
    .transform((v) =>
      (v ?? '')
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean),
    ),
  /** Name in email subjects and bodies. */
  APP_NAME: z.string().trim().min(1).default('Undangan Studio'),
  /** Outgoing email, e.g. smtps://user:pass@smtp.example.com:465. Unset = emails go to the API log. */
  SMTP_URL: optional(z.string().regex(/^smtps?:\/\//, 'must be an smtp:// or smtps:// URL')),
  /** Sender of outgoing email. */
  MAIL_FROM: z.string().trim().min(3).default('Undangan Studio <no-reply@localhost>'),

  /** Midtrans (payments). Without a server key checkout answers 503; the rest of the app runs. */
  MIDTRANS_SERVER_KEY: optional(z.string().min(1)),
  /** Signature Secret Key (Settings > Access Keys): checks webhooks. Unset = the server key. */
  MIDTRANS_SIGNATURE_KEY: optional(z.string().min(1)),
  /** "true" = real money (app.midtrans.com); anything else = Sandbox. */
  MIDTRANS_IS_PRODUCTION: z
    .string()
    .optional()
    .transform((v) => v?.trim().toLowerCase() === 'true'),
  })
  .superRefine((env, ctx) => {
    // A Sandbox key with real money switched on would make every checkout fail. (The other way round
    // cannot be checked: newer Sandbox keys no longer start with "SB-".)
    if (env.MIDTRANS_IS_PRODUCTION && env.MIDTRANS_SERVER_KEY?.startsWith('SB-')) {
      ctx.addIssue({
        code: 'custom',
        path: ['MIDTRANS_SERVER_KEY'],
        message: 'is a Sandbox key (SB-...) but MIDTRANS_IS_PRODUCTION=true',
      });
    }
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
