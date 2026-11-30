import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import type { Env } from '../config/env';

export const SESSION_COOKIE = 'wi_session';

@Injectable()
export class SessionCookieService {
  constructor(@Inject(ConfigService) private readonly config: ConfigService<Env, true>) {}

  read(req: Request): string | undefined {
    const value: unknown = req.cookies?.[SESSION_COOKIE];
    return typeof value === 'string' && value.length > 0 && value.length <= 200 ? value : undefined;
  }

  set(res: Response, token: string, expiresAt: Date): void {
    res.cookie(SESSION_COOKIE, token, { ...this.options(), expires: expiresAt });
  }

  clear(res: Response): void {
    res.clearCookie(SESSION_COOKIE, this.options());
  }

  /**
   * httpOnly: unreadable from JavaScript. SameSite=Lax: not sent on cross-site POSTs, which (with
   * the JSON-only API and strict CORS origin) covers CSRF. Secure in production (HTTPS only).
   */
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
