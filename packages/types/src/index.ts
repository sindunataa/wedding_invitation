/** Shapes of API requests and responses shared by apps/web and apps/api. */

export * from './auth';
export * from './wedding';
export * from './design';

export type ComponentStatus = 'up' | 'down';

export interface ComponentCheck {
  status: ComponentStatus;
  /** Round-trip time of the check in milliseconds (only when up). */
  latencyMs?: number;
  /** Failure reason. Only filled outside production. */
  error?: string;
}

/** GET /api/v1/health — 200 when every check is up, 503 otherwise. */
export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: 'api';
  version: string;
  /** Design JSON schema version the API validates against. */
  designSchemaVersion: number;
  /** ISO 8601 timestamp of the response. */
  time: string;
  uptimeSeconds: number;
  checks: {
    database: ComponentCheck;
  };
}

export interface FieldError {
  /** Dotted path of the invalid field, e.g. "email". */
  path: string;
  message: string;
}

/** Error body returned by the API. `errors` is filled for validation failures (400). */
export interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  error?: string;
  errors?: FieldError[];
}

/** Converts Zod issues to the API's field error list (first message per field wins). */
export function toFieldErrors(
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>,
): FieldError[] {
  const seen = new Set<string>();
  const errors: FieldError[] = [];
  for (const issue of issues) {
    const path = issue.path.map(String).join('.');
    if (seen.has(path)) continue;
    seen.add(path);
    errors.push({ path, message: issue.message });
  }
  return errors;
}
export * from './template';
export * from './asset';
export * from './wish';
export * from './guest';
export * from './checkin';
export * from './embed';
export * from './billing';
export * from './identity';
export * from './admin';
