import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ASSET_LIMITS, type AssetListResponse, type AssetResponse } from '@wedding/types';
import type { AuthContext } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { AssetsService } from './assets.service';

const uuid = new ParseUUIDPipe();

@Controller('weddings/:id/assets')
export class AssetsController {
  constructor(private readonly assets: AssetsService) {}

  @Get()
  list(@CurrentAuth() auth: AuthContext, @Param('id', uuid) id: string): Promise<AssetListResponse> {
    return this.assets.list(id, auth.user.id);
  }

  /** multipart/form-data with one file (photo, music or background video) in the field "file". */
  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: Math.max(ASSET_LIMITS.maxUploadBytes, ASSET_LIMITS.maxAudioBytes, ASSET_LIMITS.maxVideoBytes), files: 1, fields: 5 },
    }),
  )
  async upload(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<AssetResponse> {
    const asset = await this.assets.upload(
      id,
      auth.user.id,
      file && { buffer: file.buffer, originalName: file.originalname, size: file.size },
    );
    return { asset };
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':assetId')
  async remove(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
    @Param('assetId') assetId: string,
    @Query('force') force?: string,
  ): Promise<void> {
    await this.assets.remove(id, auth.user.id, assetId, force === '1' || force === 'true');
  }
}
