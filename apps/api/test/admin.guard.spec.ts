import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { AdminGuard } from '../src/admin/admin.guard';

const contextFor = (email?: string) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ auth: email ? { user: { email } } : undefined }) }) }) as any;

describe('AdminGuard', () => {
  const guard = new AdminGuard({ get: () => ['owner@example.com'] } as any);

  it('lets listed emails in, whatever their case', () => {
    expect(guard.canActivate(contextFor('Owner@Example.com'))).toBe(true);
  });

  it('refuses everyone else', () => {
    expect(() => guard.canActivate(contextFor('someone@example.com'))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(contextFor())).toThrow(ForbiddenException);
  });
});
