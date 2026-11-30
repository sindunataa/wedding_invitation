import { z } from 'zod';

/** Emails are trimmed and lower-cased before validation, so the API stores one canonical form. */
export const emailSchema = z
  .string({ error: 'Email wajib diisi' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Format email tidak valid' }).max(254, 'Email terlalu panjang'));

export const passwordSchema = z
  .string({ error: 'Password wajib diisi' })
  .min(8, 'Password minimal 8 karakter')
  .max(128, 'Password maksimal 128 karakter');

export const nameSchema = z
  .string({ error: 'Nama wajib diisi' })
  .trim()
  .min(1, 'Nama wajib diisi')
  .max(100, 'Nama maksimal 100 karakter');

/** Login accepts any non-empty password so old accounts keep working if the policy changes. */
const anyPasswordSchema = z
  .string({ error: 'Password wajib diisi' })
  .min(1, 'Password wajib diisi')
  .max(128, 'Password maksimal 128 karakter');

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: anyPasswordSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20, 'Token tidak valid').max(200, 'Token tidak valid'),
  password: passwordSchema,
});

export const updateProfileSchema = z.object({
  name: nameSchema,
});

export const changePasswordSchema = z
  .object({
    currentPassword: anyPasswordSchema,
    newPassword: passwordSchema,
  })
  .refine((d) => d.currentPassword !== d.newPassword, {
    path: ['newPassword'],
    message: 'Password baru harus berbeda dari password lama',
  });

export type RegisterRequest = z.input<typeof registerSchema>;
export type LoginRequest = z.input<typeof loginSchema>;
export type ForgotPasswordRequest = z.input<typeof forgotPasswordSchema>;
export type ResetPasswordRequest = z.input<typeof resetPasswordSchema>;
export type UpdateProfileRequest = z.input<typeof updateProfileSchema>;
export type ChangePasswordRequest = z.input<typeof changePasswordSchema>;

export type RegisterInput = z.output<typeof registerSchema>;
export type LoginInput = z.output<typeof loginSchema>;
export type ForgotPasswordInput = z.output<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.output<typeof resetPasswordSchema>;
export type UpdateProfileInput = z.output<typeof updateProfileSchema>;
export type ChangePasswordInput = z.output<typeof changePasswordSchema>;

/** The user as the API exposes it (never includes the password hash). */
export interface UserDto {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  /** ISO 8601. */
  createdAt: string;
}

/** Body of register, login, GET /auth/me and PATCH /users/me. */
export interface AuthResponse {
  user: UserDto;
}
