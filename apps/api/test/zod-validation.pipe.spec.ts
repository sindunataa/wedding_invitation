import { BadRequestException } from '@nestjs/common';
import { registerSchema } from '@wedding/types';
import { describe, expect, it } from 'vitest';
import { ZodValidationPipe } from '../src/common/zod-validation.pipe';

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(registerSchema);

  it('returns the normalized value', () => {
    expect(pipe.transform({ name: ' Aisyah ', email: 'AISYAH@example.com', password: 'rahasia123' })).toEqual({
      name: 'Aisyah',
      email: 'aisyah@example.com',
      password: 'rahasia123',
    });
  });

  it('throws 400 with field errors', () => {
    try {
      pipe.transform({ name: 'Aisyah', email: 'x', password: '1' });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(BadRequestException);
      expect((err as BadRequestException).getResponse()).toEqual({
        statusCode: 400,
        message: 'Data yang dikirim tidak valid',
        error: 'Bad Request',
        errors: [
          { path: 'email', message: 'Format email tidak valid' },
          { path: 'password', message: 'Password minimal 8 karakter' },
        ],
      });
    }
  });
});
