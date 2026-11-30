import type { ApiErrorResponse } from '@wedding/types';

function errorBody(err: unknown): ApiErrorResponse | undefined {
  const data = (err as { data?: unknown } | null)?.data;
  if (data && typeof data === 'object' && 'statusCode' in data) {
    return data as ApiErrorResponse;
  }
  return undefined;
}

/** HTTP status of a failed $fetch call; undefined when the server was not reached. */
export function apiStatus(err: unknown): number | undefined {
  return (err as { statusCode?: number } | null)?.statusCode ?? errorBody(err)?.statusCode;
}

export function isUnauthorized(err: unknown): boolean {
  return apiStatus(err) === 401;
}

/** A sentence to show above a form. */
export function apiErrorMessage(err: unknown, fallback = 'Terjadi kesalahan. Silakan coba lagi.'): string {
  const status = apiStatus(err);
  if (status === undefined) {
    return 'Server tidak bisa dihubungi. Periksa koneksi lalu coba lagi.';
  }
  if (status === 429) {
    return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
  }
  const message = errorBody(err)?.message;
  return (Array.isArray(message) ? message[0] : message) || fallback;
}

/** Per-field messages from a 400/409 response, keyed by field path. */
export function apiFieldErrors(err: unknown): FieldErrors {
  const errors: FieldErrors = {};
  for (const e of errorBody(err)?.errors ?? []) {
    errors[e.path] ??= e.message;
  }
  return errors;
}

/** Only same-site paths, so ?redirect= cannot send users to another website. */
export function safeRedirect(value: unknown, fallback = '/dashboard'): string {
  return typeof value === 'string' && /^\/(?![/\\])/.test(value) ? value : fallback;
}

/** Every message in `errors` (e.g. all reasons a wedding cannot be published yet). */
export function apiErrorList(err: unknown): string[] {
  return (errorBody(err)?.errors ?? []).map((e) => e.message);
}
