import { toFieldErrors } from '@wedding/types';
import type { z } from 'zod';

export type FieldErrors = Record<string, string>;

export type FormValidation<T> = { ok: true; data: T } | { ok: false; errors: FieldErrors };

/** Runs the same Zod schema the API uses, returning the first message per field. */
export function validateForm<S extends z.ZodType>(schema: S, value: unknown): FormValidation<z.output<S>> {
  const result = schema.safeParse(value);
  if (result.success) {
    return { ok: true, data: result.data };
  }
  return {
    ok: false,
    errors: Object.fromEntries(toFieldErrors(result.error.issues).map((e) => [e.path, e.message])),
  };
}
