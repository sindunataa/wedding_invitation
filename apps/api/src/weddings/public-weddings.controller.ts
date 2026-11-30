import { Controller, Get, Param } from '@nestjs/common';
import type { PublicWeddingResponse } from '@wedding/types';
import { Public } from '../common/public.decorator';
import { WeddingsService } from './weddings.service';

/** Read-only data for the public invitation page. Only published weddings are visible. */
@Public()
@Controller('public/weddings')
export class PublicWeddingsController {
  constructor(private readonly weddings: WeddingsService) {}

  @Get(':slug')
  async get(@Param('slug') slug: string): Promise<PublicWeddingResponse> {
    return { wedding: await this.weddings.getPublished(slug) };
  }
}
