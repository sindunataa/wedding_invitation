/** Shapes of API requests and responses shared by apps/web and apps/api. */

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

/** Error body returned by the API (NestJS default exception shape). */
export interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  error?: string;
}
