import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import type { Env } from '../config/env';
import type { UsherAccessRecord } from '../database/schema';
import { CheckinsService } from './checkins.service';

export const USHER_COOKIE = 'wi_usher';

export type UsherRequest = Request & { usher?: UsherAccessRecord; usherToken?: string };

/** The usher's session cookie, separate from the couple's login (both can live in one browser). */
@Injectable()
export class UsherCookieService {
  constructor(@Inject(ConfigService) private readonly config: ConfigService<Env, true>) {}

  read(req: Request): string | undefined {
    const value: unknown = req.cookies?.[USHER_COOKIE];
    return typeof value === 'string' && value.length > 0 && value.length <= 200 ? value : undefined;
  }

  set(res: Response, token: string, expiresAt: Date): void {
    res.cookie(USHER_COOKIE, token, { ...this.options(), expires: expiresAt });
  }

  clear(res: Response): void {
    res.clearCookie(USHER_COOKIE, this.options());
  }

  /** Same rules as the login cookie: httpOnly, SameSite=Lax, Secure in production. */
  private options(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.get('NODE_ENV', { infer: true }) === 'production',
      path: '/',
      domain: this.config.get('COOKIE_DOMAIN', { infer: true }),
    };
  }
}

/** Usher routes: a valid wi_usher session whose link is neither expired nor revoked. */
@Injectable()
export class UsherGuard implements CanActivate {
  constructor(
    private readonly checkins: CheckinsService,
    private readonly cookies: UsherCookieService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<UsherRequest>();
    const token = this.cookies.read(req);
    const access = token ? await this.checkins.validateSession(token) : null;
    if (!token || !access) {
      throw new UnauthorizedException('Sesi penerima tamu berakhir. Buka lagi link penerima tamu dan masukkan PIN.');
    }
    req.usher = access;
    req.usherToken = token;
    return true;
  }
}

/** The usher access behind the request (set by UsherGuard). */
export const CurrentUsher = createParamDecorator((_: unknown, ctx: ExecutionContext): UsherAccessRecord => {
  const req = ctx.switchToHttp().getRequest<UsherRequest>();
  if (!req.usher) throw new UnauthorizedException('Sesi penerima tamu berakhir.');
  return req.usher;
});
