import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Put, Query } from '@nestjs/common';
import type { TemplateDetailResponse, TemplateListResponse } from '@wedding/types';
import type { AuthContext } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { TemplatesService } from './templates.service';

@Controller('templates')
export class TemplatesController {
  constructor(private readonly templates: TemplatesService) {}

  @Get()
  list(
    @CurrentAuth() auth: AuthContext,
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('favorites') favorites?: string,
  ): Promise<TemplateListResponse> {
    return this.templates.list(auth.user.id, {
      query: q?.slice(0, 100),
      category,
      favoritesOnly: favorites === '1' || favorites === 'true',
    });
  }

  @Get(':templateId')
  get(
    @CurrentAuth() auth: AuthContext,
    @Param('templateId') templateId: string,
    @Query('variant') variant?: string,
  ): Promise<TemplateDetailResponse> {
    return this.templates.get(auth.user.id, templateId, variant);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Put(':templateId/favorite')
  async favorite(@CurrentAuth() auth: AuthContext, @Param('templateId') templateId: string): Promise<void> {
    await this.templates.setFavorite(auth.user.id, templateId, true);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @Delete(':templateId/favorite')
  async unfavorite(@CurrentAuth() auth: AuthContext, @Param('templateId') templateId: string): Promise<void> {
    await this.templates.setFavorite(auth.user.id, templateId, false);
  }
}
