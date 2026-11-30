/** True when a query failed on a unique constraint (Postgres 23505), optionally a specific one. */
export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  // Drizzle wraps driver errors; the pg error is either the error itself or its cause.
  for (let e: unknown = err, depth = 0; e && depth < 3; e = (e as { cause?: unknown }).cause, depth++) {
    const pgErr = e as { code?: string; constraint?: string };
    if (pgErr.code === '23505') {
      return constraint === undefined || pgErr.constraint === constraint;
    }
  }
  return false;
}
