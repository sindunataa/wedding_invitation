import { describe, expect, it } from 'vitest';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  toFieldErrors,
} from '../src';

describe('registerSchema', () => {
  it('normalizes email and trims name', () => {
    expect(
      registerSchema.parse({ name: '  Rizky ', email: '  Rizky@Example.COM ', password: 'rahasia123' }),
    ).toEqual({ name: 'Rizky', email: 'rizky@example.com', password: 'rahasia123' });
  });

  it('reports every invalid field in Indonesian', () => {
    const result = registerSchema.safeParse({ name: '  ', email: 'bukan-email', password: 'pendek' });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(toFieldErrors(result.error.issues)).toEqual([
      { path: 'name', message: 'Nama wajib diisi' },
      { path: 'email', message: 'Format email tidak valid' },
      { path: 'password', message: 'Password minimal 8 karakter' },
    ]);
  });

  it('rejects missing fields', () => {
    const result = registerSchema.safeParse({});
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(toFieldErrors(result.error.issues).map((e) => e.path)).toEqual(['name', 'email', 'password']);
  });
});

describe('loginSchema', () => {
  it('accepts short legacy passwords but not empty ones', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });
});

describe('resetPasswordSchema', () => {
  it('requires a plausible token', () => {
    expect(resetPasswordSchema.safeParse({ token: 'abc', password: 'rahasia123' }).success).toBe(false);
    expect(
      resetPasswordSchema.safeParse({ token: 'x'.repeat(43), password: 'rahasia123' }).success,
    ).toBe(true);
  });
});

describe('changePasswordSchema', () => {
  it('rejects reusing the current password', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'rahasia123',
      newPassword: 'rahasia123',
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(toFieldErrors(result.error.issues)).toEqual([
      { path: 'newPassword', message: 'Password baru harus berbeda dari password lama' },
    ]);
  });
});

describe('toFieldErrors', () => {
  it('keeps only the first message per field', () => {
    expect(
      toFieldErrors([
        { path: ['email'], message: 'a' },
        { path: ['email'], message: 'b' },
        { path: ['items', 0, 'name'], message: 'c' },
      ]),
    ).toEqual([
      { path: 'email', message: 'a' },
      { path: 'items.0.name', message: 'c' },
    ]);
  });
});
