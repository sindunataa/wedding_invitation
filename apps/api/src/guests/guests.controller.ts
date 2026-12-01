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
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  type BulkGuestsInput,
  type BulkGuestsResponse,
  bulkGuestsSchema,
  type GuestInput,
  guestInputSchema,
  type GuestListResponse,
  type GuestResponse,
  type PublicGuestResponse,
  type RsvpInput,
  rsvpInputSchema,
  type RsvpResponse,
} from '@wedding/types';
import type { AuthContext } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { Public } from '../common/public.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { GuestsService } from './guests.service';

const uuid = new ParseUUIDPipe();

/** The couple: guest list. */
@Controller('weddings/:id/guests')
export class GuestsController {
  constructor(private readonly guests: GuestsService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext, @Param('id', uuid) id: string): Promise<GuestListResponse> {
    return this.guests.list(id, auth.user.id);
  }

  @Post()
  async create(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(guestInputSchema)) body: GuestInput,
  ): Promise<GuestResponse> {
    const [guest] = await this.guests.create(id, auth.user.id, [body]);
    return { guest: guest! };
  }

  @Post('bulk')
  async bulk(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(bulkGuestsSchema)) body: BulkGuestsInput,
  ): Promise<BulkGuestsResponse> {
    const guests = await this.guests.create(id, auth.user.id, body.guests);
    return { created: guests.length, guests };
  }

  @Patch(':guestId')
  async update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
    @Param('guestId') guestId: string,
    @Body(new ZodValidationPipe(guestInputSchema)) body: GuestInput,
  ): Promise<GuestResponse> {
    return { guest: await this.guests.update(id, auth.user.id, guestId, body) };
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':guestId')
  async remove(@CurrentAuth() auth: AuthContext, @Param('id', uuid) id: string, @Param('guestId') guestId: string): Promise<void> {
    await this.guests.remove(id, auth.user.id, guestId);
  }
}

/** Guests: their personal link (/<slug>?g=<token>). */
@Public()
@Controller('public/weddings/:slug/guests/:token')
export class PublicGuestsController {
  constructor(private readonly guests: GuestsService) {}

  @Get()
  async get(@Param('slug') slug: string, @Param('token') token: string): Promise<PublicGuestResponse> {
    return { guest: await this.guests.getPublic(slug, token) };
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('open')
  async open(@Param('slug') slug: string, @Param('token') token: string): Promise<void> {
    await this.guests.markOpened(slug, token);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Put('rsvp')
  async rsvp(
    @Param('slug') slug: string,
    @Param('token') token: string,
    @Body(new ZodValidationPipe(rsvpInputSchema)) body: RsvpInput,
  ): Promise<RsvpResponse> {
    return { rsvp: await this.guests.answer(slug, token, body) };
  }
}
