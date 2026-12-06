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
} from '@nestjs/common';
import {
  type CoupleInput,
  coupleSchema,
  type CreateWeddingInput,
  createWeddingSchema,
  type EventsInput,
  eventsSchema,
  type SlugAvailabilityResponse,
  type UpdateWeddingInput,
  updateWeddingSchema,
  type WeddingListResponse,
  type WeddingResponse,
} from '@wedding/types';
import type { AuthContext } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { WeddingsService } from './weddings.service';

const idPipe = new ParseUUIDPipe();

@Controller('weddings')
export class WeddingsController {
  constructor(private readonly weddings: WeddingsService) {}

  @Get()
  async list(@CurrentAuth() auth: AuthContext): Promise<WeddingListResponse> {
    return { weddings: await this.weddings.list(auth.user.id) };
  }

  /** Declared before ":id" so the path is not taken for an id. */
  @Get('slug-availability')
  checkSlug(
    @Query('slug') slug: string | undefined,
    @Query('exceptId', new ParseUUIDPipe({ optional: true })) exceptId: string | undefined,
  ): Promise<SlugAvailabilityResponse> {
    return this.weddings.checkSlug(slug ?? '', exceptId);
  }

  @Post()
  async create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(createWeddingSchema)) body: CreateWeddingInput,
  ): Promise<WeddingResponse> {
    return { wedding: await this.weddings.create(auth.user.id, body) };
  }

  @Get(':id')
  async get(@CurrentAuth() auth: AuthContext, @Param('id', idPipe) id: string): Promise<WeddingResponse> {
    return { wedding: await this.weddings.get(id, auth.user.id) };
  }

  @Patch(':id')
  async update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodValidationPipe(updateWeddingSchema)) body: UpdateWeddingInput,
  ): Promise<WeddingResponse> {
    return { wedding: await this.weddings.update(id, auth.user.id, body) };
  }

  /** Shareable watermarked preview (/pratinjau/<token>); a new one replaces the old. */
  @HttpCode(HttpStatus.OK)
  @Post(':id/preview-link')
  async createPreviewLink(@CurrentAuth() auth: AuthContext, @Param('id', idPipe) id: string): Promise<WeddingResponse> {
    return { wedding: await this.weddings.createPreviewLink(id, auth.user.id) };
  }

  @Delete(':id/preview-link')
  async deletePreviewLink(@CurrentAuth() auth: AuthContext, @Param('id', idPipe) id: string): Promise<WeddingResponse> {
    return { wedding: await this.weddings.deletePreviewLink(id, auth.user.id) };
  }

  @Put(':id/couple')
  async updateCouple(
    @CurrentAuth() auth: AuthContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodValidationPipe(coupleSchema)) body: CoupleInput,
    @Query('useCorrection') useCorrection: string | undefined,
  ): Promise<WeddingResponse> {
    return { wedding: await this.weddings.updateCouple(id, auth.user.id, body, useCorrection === 'true') };
  }

  @Put(':id/events')
  async replaceEvents(
    @CurrentAuth() auth: AuthContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodValidationPipe(eventsSchema)) body: EventsInput,
    @Query('useCorrection') useCorrection: string | undefined,
  ): Promise<WeddingResponse> {
    return { wedding: await this.weddings.replaceEvents(id, auth.user.id, body, useCorrection === 'true') };
  }

  @HttpCode(HttpStatus.OK)
  @Post(':id/publish')
  async publish(@CurrentAuth() auth: AuthContext, @Param('id', idPipe) id: string): Promise<WeddingResponse> {
    return { wedding: await this.weddings.publish(id, auth.user.id) };
  }

  @HttpCode(HttpStatus.OK)
  @Post(':id/unpublish')
  async unpublish(@CurrentAuth() auth: AuthContext, @Param('id', idPipe) id: string): Promise<WeddingResponse> {
    return { wedding: await this.weddings.unpublish(id, auth.user.id) };
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':id')
  async remove(@CurrentAuth() auth: AuthContext, @Param('id', idPipe) id: string): Promise<void> {
    await this.weddings.remove(id, auth.user.id);
  }
}
