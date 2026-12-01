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
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import {
  type CreateWishInput,
  createWishSchema,
  type OwnerWishDto,
  type OwnerWishListResponse,
  type UpdateWishInput,
  updateWishSchema,
  WISH_LIMITS,
  type WishListResponse,
  type WishResponse,
} from '@wedding/types';
import type { AuthContext } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { Public } from '../common/public.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { WishesService } from './wishes.service';

/** Guests: read and send wishes on a published invitation (no login). */
@Public()
@Controller('public/weddings/:slug/wishes')
export class PublicWishesController {
  constructor(private readonly wishes: WishesService) {}

  @Get()
  list(@Param('slug') slug: string, @Query('before') before?: string): Promise<WishListResponse> {
    return this.wishes.listPublic(slug, before);
  }

  /** multipart/form-data: guestName, message, mediaKind, durationMs, website (honeypot), file. */
  @Throttle({ default: { limit: 5, ttl: 10 * 60_000 } })
  @Post()
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: WISH_LIMITS.maxUploadBytes, files: 1, fields: 10, fieldSize: 4096 } }),
  )
  async create(
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(createWishSchema)) body: CreateWishInput,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<WishResponse> {
    return { wish: await this.wishes.create(slug, body, file && { buffer: file.buffer, size: file.size }) };
  }
}

/** The couple: moderate the wishes of their wedding. */
@Controller('weddings/:id/wishes')
export class WishesController {
  constructor(private readonly wishes: WishesService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext, @Param('id', new ParseUUIDPipe()) id: string): Promise<OwnerWishListResponse> {
    return this.wishes.listForOwner(id, auth.user.id);
  }

  @Patch(':wishId')
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('wishId') wishId: string,
    @Body(new ZodValidationPipe(updateWishSchema)) body: UpdateWishInput,
  ): Promise<OwnerWishDto> {
    return this.wishes.setHidden(id, auth.user.id, wishId, body.hidden);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':wishId')
  async remove(
    @CurrentAuth() auth: AuthContext,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('wishId') wishId: string,
  ): Promise<void> {
    await this.wishes.remove(id, auth.user.id, wishId);
  }
}
