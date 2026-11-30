import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  type AuthResponse,
  type ChangePasswordInput,
  changePasswordSchema,
  type ForgotPasswordInput,
  forgotPasswordSchema,
  type LoginInput,
  loginSchema,
  type RegisterInput,
  registerSchema,
  type ResetPasswordInput,
  resetPasswordSchema,
} from '@wedding/types';
import type { Request, Response } from 'express';
import { Public } from '../common/public.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { toUserDto } from '../users/user.mapper';
import { AuthService } from './auth.service';
import { type AuthContext, requestMeta } from './auth.types';
import { CurrentAuth } from './current-auth.decorator';
import { SessionCookieService } from './session-cookie.service';

/** Per client IP. Tight enough to slow password guessing, loose enough for typos. */
const CREDENTIALS_LIMIT = { default: { limit: 10, ttl: 60_000 } };
const EMAIL_LIMIT = { default: { limit: 5, ttl: 15 * 60_000 } };

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookies: SessionCookieService,
  ) {}

  @Public()
  @Throttle(CREDENTIALS_LIMIT)
  @Post('register')
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const { user, token, expiresAt } = await this.auth.register(body, requestMeta(req));
    this.cookies.set(res, token, expiresAt);
    return { user: toUserDto(user) };
  }

  @Public()
  @Throttle(CREDENTIALS_LIMIT)
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const { user, token, expiresAt } = await this.auth.login(body, requestMeta(req));
    this.cookies.set(res, token, expiresAt);
    return { user: toUserDto(user) };
  }

  /** Public so a stale or missing cookie still gets cleared. */
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const token = this.cookies.read(req);
    if (token) {
      await this.auth.logout(token);
    }
    this.cookies.clear(res);
  }

  @Get('me')
  me(@CurrentAuth() auth: AuthContext): AuthResponse {
    return { user: toUserDto(auth.user) };
  }

  @Public()
  @Throttle(EMAIL_LIMIT)
  @HttpCode(HttpStatus.ACCEPTED)
  @Post('forgot-password')
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) body: ForgotPasswordInput,
  ): Promise<{ message: string }> {
    await this.auth.forgotPassword(body.email);
    return { message: 'Jika email terdaftar, link reset password sudah dikirim.' };
  }

  @Public()
  @Throttle(CREDENTIALS_LIMIT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('reset-password')
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordInput,
  ): Promise<void> {
    await this.auth.resetPassword(body.token, body.password);
  }

  @Throttle(CREDENTIALS_LIMIT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('password')
  async changePassword(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePasswordInput,
  ): Promise<void> {
    await this.auth.changePassword(auth.user, auth.sessionId, body);
  }
}
