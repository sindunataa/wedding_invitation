import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import {
  type ApplyTemplateInput,
  applyTemplateSchema,
  type CreateDesignVersionInput,
  createDesignVersionSchema,
  type DesignResponse,
  type DesignVersionDetailResponse,
  type DesignVersionListResponse,
  type DesignVersionResponse,
  type SaveDesignResponse,
  saveDesignSchema,
} from '@wedding/types';
import type { z } from 'zod';
import type { AuthContext } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { DesignsService } from './designs.service';

const uuid = new ParseUUIDPipe();

@Controller('weddings/:id/design')
export class DesignsController {
  constructor(private readonly designs: DesignsService) {}

  @Get()
  async get(@CurrentAuth() auth: AuthContext, @Param('id', uuid) id: string): Promise<DesignResponse> {
    return { design: await this.designs.get(id, auth.user.id) };
  }

  @Put()
  save(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(saveDesignSchema)) body: z.output<typeof saveDesignSchema>,
  ): Promise<SaveDesignResponse> {
    return this.designs.save(id, auth.user.id, body);
  }

  @HttpCode(HttpStatus.OK)
  @Post('apply-template')
  async applyTemplate(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(applyTemplateSchema)) body: ApplyTemplateInput,
  ): Promise<DesignResponse> {
    return { design: await this.designs.applyTemplate(id, auth.user.id, body) };
  }

  @Get('versions')
  async listVersions(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
  ): Promise<DesignVersionListResponse> {
    return { versions: await this.designs.listVersions(id, auth.user.id) };
  }

  @Post('versions')
  async createVersion(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
    @Body(new ZodValidationPipe(createDesignVersionSchema)) body: CreateDesignVersionInput,
  ): Promise<DesignVersionResponse> {
    return { version: await this.designs.createVersion(id, auth.user.id, body) };
  }

  @Get('versions/:versionId')
  getVersion(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
    @Param('versionId', uuid) versionId: string,
  ): Promise<DesignVersionDetailResponse> {
    return this.designs.getVersion(id, auth.user.id, versionId);
  }

  @HttpCode(HttpStatus.OK)
  @Post('versions/:versionId/restore')
  async restore(
    @CurrentAuth() auth: AuthContext,
    @Param('id', uuid) id: string,
    @Param('versionId', uuid) versionId: string,
  ): Promise<DesignResponse> {
    return { design: await this.designs.restore(id, auth.user.id, versionId) };
  }
}
