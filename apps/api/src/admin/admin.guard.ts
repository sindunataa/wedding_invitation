import { type CanActivate, type ExecutionContext, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthRequest } from '../auth/auth.types';
import type { Env } from '../config/env';

/** Only users whose email is in ADMIN_EMAILS. Runs after the global SessionGuard. */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(@Inject(ConfigService) private readonly config: ConfigService<Env, true>) {}

  canActivate(context: ExecutionContext): boolean {
    const email = context.switchToHttp().getRequest<AuthRequest>().auth?.user.email;
    if (!email || !this.config.get('ADMIN_EMAILS', { infer: true }).includes(email.toLowerCase())) {
      throw new ForbiddenException('Halaman ini khusus admin');
    }
    return true;
  }
}
