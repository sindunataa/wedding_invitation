import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  type CheckinInput,
  checkinInputSchema,
  type CheckinListResponse,
  type CheckinPassResponse,
  type CheckinResultResponse,
  type CheckinSettingsInput,
  type CheckinSettingsResponse,
  checkinSettingsSchema,
  type CheckinUpdateInput,
  checkinUpdateSchema,
  type CreateUsherAccessResponse,
  type ScreenInfoResponse,
  type ScreenLinkResponse,
  type UsherAccessInput,
  usherAccessInputSchema,
  type UsherAccessListResponse,
  type UsherGuestSearchResponse,
  type UsherLoginInput,
  usherLoginSchema,
  type UsherMeResponse,
  type UsherRosterResponse,
  type WalkInInput,
  walkInInputSchema,
} from '@wedding/types';
import type { Response } from 'express';
import { type AuthContext, requestMeta } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { Public } from '../common/public.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { UsherAccessRecord } from '../database/schema';
import { CheckinsService } from './checkins.service';
import { CurrentUsher, UsherCookieService, UsherGuard, type UsherRequest } from './usher-session';

const uuid = new ParseUUIDPipe();

/** The couple: usher links and the attendance list. */
@Controller('weddings/:id')
export class CheckinsController {
  constructor(private readonly checkins: CheckinsService) {}

  @Get('ushers')
  async listUshers(@CurrentAuth() auth: AuthContext, @Param('id', uuid) id: string): Promise<UsherAccessListResponse> {
    return { accesses: await this.checkins.listAccesses(id, auth.user.id) };
  }

  @Post('ushers')
  createUsher(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(usherAccessInputSchema)) body: UsherAccessInput,
  ): Promise<CreateUsherAccessResponse> {
    return this.checkins.createAccess(id, auth.user.id, body);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('ushers/:accessId')
  async revokeUsher(@CurrentAuth() auth: AuthContext, @Param('id', uuid) id: string, @Param('accessId') accessId: string): Promise<void> {
    await this.checkins.revokeAccess(id, auth.user.id, accessId);
  }

  @Get('checkins')
  list(@CurrentAuth() auth: AuthContext, @Param('id', uuid) id: string): Promise<CheckinListResponse> {
    return this.checkins.listForOwner(id, auth.user.id);
  }

  @Post('checkins')
  async checkIn(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(checkinInputSchema)) body: CheckinInput,
  ): Promise<CheckinResultResponse> {
    await this.checkins.ownerWedding(id, auth.user.id);
    return this.checkins.checkIn(id, { kind: 'couple', userId: auth.user.id }, body);
  }

  @Post('walk-ins')
  async walkIn(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(walkInInputSchema)) body: WalkInInput,
  ): Promise<CheckinResultResponse> {
    await this.checkins.ownerWedding(id, auth.user.id);
    return this.checkins.walkIn(id, { kind: 'couple', userId: auth.user.id }, body);
  }

  @Patch('checkins/:guestId')
  async update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
    @Param('guestId') guestId: string,
    @Body(new ZodValidationPipe(checkinUpdateSchema)) body: CheckinUpdateInput,
  ): Promise<CheckinResultResponse> {
    await this.checkins.ownerWedding(id, auth.user.id);
    return this.checkins.update(id, guestId, body);
  }

  @Get('checkin-settings')
  async settings(@CurrentAuth() auth: AuthContext, @Param('id', uuid) id: string): Promise<CheckinSettingsResponse> {
    return { settings: await this.checkins.getSettings(id, auth.user.id) };
  }

  @Put('checkin-settings')
  async saveSettings(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(checkinSettingsSchema)) body: CheckinSettingsInput,
  ): Promise<CheckinSettingsResponse> {
    return { settings: await this.checkins.saveSettings(id, auth.user.id, body) };
  }

  @Post('screen-link')
  async screenLink(@CurrentAuth() auth: AuthContext, @Param('id', uuid) id: string): Promise<ScreenLinkResponse> {
    return { token: await this.checkins.createScreenLink(id, auth.user.id) };
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('screen-link')
  async removeScreenLink(@CurrentAuth() auth: AuthContext, @Param('id', uuid) id: string): Promise<void> {
    await this.checkins.removeScreenLink(id, auth.user.id);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('checkins/:guestId')
  async undo(@CurrentAuth() auth: AuthContext, @Param('id', uuid) id: string, @Param('guestId') guestId: string): Promise<void> {
    await this.checkins.ownerWedding(id, auth.user.id);
    await this.checkins.undo(id, guestId);
  }
}

/** Ushers: the shared "penerima tamu" link plus PIN, then scanning and searching. */
@Public()
@Controller('usher')
export class UsherController {
  constructor(
    private readonly checkins: CheckinsService,
    private readonly cookies: UsherCookieService,
  ) {}

  // Guessing PINs: 10 tries per minute per IP, and the 256-bit link itself is the real secret.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(
    @Req() req: UsherRequest,
    @Res({ passthrough: true }) res: Response,
    @Body(new ZodValidationPipe(usherLoginSchema)) body: UsherLoginInput,
  ): Promise<UsherMeResponse> {
    const { token, expiresAt, me } = await this.checkins.login(body, requestMeta(req));
    this.cookies.set(res, token, expiresAt);
    return me;
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  async logout(@Req() req: UsherRequest, @Res({ passthrough: true }) res: Response): Promise<void> {
    const token = this.cookies.read(req);
    if (token) await this.checkins.logout(token);
    this.cookies.clear(res);
  }

  @UseGuards(UsherGuard)
  @Get('me')
  me(@CurrentUsher() usher: UsherAccessRecord): Promise<UsherMeResponse> {
    return this.checkins.me(usher);
  }

  @UseGuards(UsherGuard)
  @Get('guests')
  async search(@CurrentUsher() usher: UsherAccessRecord, @Query('q') q?: string): Promise<UsherGuestSearchResponse> {
    return { guests: await this.checkins.search(usher, typeof q === 'string' ? q : '') };
  }

  @UseGuards(UsherGuard)
  @Get('checkins')
  recent(@CurrentUsher() usher: UsherAccessRecord): Promise<CheckinListResponse> {
    return this.checkins.list(usher.weddingId, 30);
  }

  @UseGuards(UsherGuard)
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @Post('checkins')
  checkIn(
    @CurrentUsher() usher: UsherAccessRecord,
    @Body(new ZodValidationPipe(checkinInputSchema)) body: CheckinInput,
  ): Promise<CheckinResultResponse> {
    return this.checkins.checkIn(usher.weddingId, { kind: 'usher', access: usher }, body);
  }

  @UseGuards(UsherGuard)
  @Post('walk-ins')
  walkIn(
    @CurrentUsher() usher: UsherAccessRecord,
    @Body(new ZodValidationPipe(walkInInputSchema)) body: WalkInInput,
  ): Promise<CheckinResultResponse> {
    return this.checkins.walkIn(usher.weddingId, { kind: 'usher', access: usher }, body);
  }

  @UseGuards(UsherGuard)
  @Patch('checkins/:guestId')
  update(
    @CurrentUsher() usher: UsherAccessRecord,
    @Param('guestId') guestId: string,
    @Body(new ZodValidationPipe(checkinUpdateSchema)) body: CheckinUpdateInput,
  ): Promise<CheckinResultResponse> {
    return this.checkins.update(usher.weddingId, guestId, body);
  }

  @UseGuards(UsherGuard)
  @Get('roster')
  async roster(@CurrentUsher() usher: UsherAccessRecord): Promise<UsherRosterResponse> {
    return { guests: await this.checkins.roster(usher) };
  }

  @UseGuards(UsherGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete('checkins/:guestId')
  async undo(@CurrentUsher() usher: UsherAccessRecord, @Param('guestId') guestId: string): Promise<void> {
    await this.checkins.undo(usher.weddingId, guestId);
  }
}

/** The welcome screen (/layar/<token>): names of arriving guests, nothing else. */
@Public()
@Controller('public/screens')
export class ScreenController {
  constructor(private readonly checkins: CheckinsService) {}

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':token')
  info(@Param('token') token: string): Promise<ScreenInfoResponse> {
    return this.checkins.screenInfo(token);
  }
}

/** The page a guest sees when opening their own QR (/hadir/<code>). */
@Public()
@Controller('public/checkin-pass')
export class CheckinPassController {
  constructor(private readonly checkins: CheckinsService) {}

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':code')
  async get(@Param('code') code: string): Promise<CheckinPassResponse> {
    return { pass: await this.checkins.pass(code) };
  }
}
