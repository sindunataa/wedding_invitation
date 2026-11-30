import { createParamDecorator, type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { AuthContext, AuthRequest } from './auth.types';

/** Injects the logged-in user and session id set by SessionGuard. */
export const CurrentAuth = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthContext => {
  const req = ctx.switchToHttp().getRequest<AuthRequest>();
  if (!req.auth) {
    throw new UnauthorizedException('Silakan login terlebih dahulu');
  }
  return req.auth;
});
