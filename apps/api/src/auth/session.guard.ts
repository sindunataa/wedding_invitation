import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { IS_PUBLIC_KEY } from '../common/public.decorator';
import { AuthService } from './auth.service';
import type { AuthRequest } from './auth.types';
import { SessionCookieService } from './session-cookie.service';

/**
 * Global guard: every route needs a valid session unless marked @Public().
 * Public routes skip the session lookup entirely (no DB query for health checks or invitations).
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    private readonly cookies: SessionCookieService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const http = context.switchToHttp();
    const req = http.getRequest<AuthRequest>();
    const token = this.cookies.read(req);
    const session = token ? await this.auth.validateSession(token) : null;
    if (!token || !session) {
      throw new UnauthorizedException('Silakan login terlebih dahulu');
    }

    req.auth = { user: session.user, sessionId: session.sessionId };
    if (session.renewedExpiresAt) {
      this.cookies.set(http.getResponse<Response>(), token, session.renewedExpiresAt);
    }
    return true;
  }
}
