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

describe('guests helpers', () => {
  it('parses pasted CSV/TSV with an optional header row', async () => {
    const { parseGuestRows, bulkGuestsSchema } = await import('../src');
    const rows = parseGuestRows('Nama,HP,Grup,Jumlah\nBudi Santoso, 0812-3456-7890 ,Kantor,3\n\n"Citra";;Keluarga\nDina\t+62811111111\t\t1');
    expect(rows).toEqual([
      { name: 'Budi Santoso', phone: '0812-3456-7890', groupName: 'Kantor', maxPax: 3 },
      { name: 'Citra', phone: null, groupName: 'Keluarga', maxPax: undefined },
      { name: 'Dina', phone: '+62811111111', groupName: null, maxPax: 1 },
    ]);
    const parsed = bulkGuestsSchema.parse({ guests: rows });
    expect(parsed.guests[1]!.maxPax).toBe(2);
  });

  it('builds wa.me numbers', async () => {
    const { waNumber } = await import('../src');
    expect(waNumber('0812-3456 7890')).toBe('6281234567890');
    expect(waNumber('+62 811 111')).toBe('62811111');
    expect(waNumber('62811')).toBe('62811');
  });

  it('normalizes RSVP pax by status', async () => {
    const { rsvpInputSchema } = await import('../src');
    expect(rsvpInputSchema.parse({ status: 'attending', pax: 0 }).pax).toBe(1);
    expect(rsvpInputSchema.parse({ status: 'not_attending', pax: 4 }).pax).toBe(0);
    expect(rsvpInputSchema.parse({ status: 'maybe', pax: 2, note: ' ' })).toEqual({ status: 'maybe', pax: 0, note: null });
    expect(rsvpInputSchema.safeParse({ status: 'nanti' }).success).toBe(false);
  });

  it('validates guest phone numbers', async () => {
    const { guestInputSchema } = await import('../src');
    expect(guestInputSchema.parse({ name: 'A', phone: '' }).phone).toBeNull();
    expect(guestInputSchema.safeParse({ name: 'A', phone: 'abc' }).success).toBe(false);
  });
});
