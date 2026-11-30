import { Controller, Get, Param } from '@nestjs/common';
import { visibleSections } from '@wedding/design-schema';
import type { PublicWeddingResponse } from '@wedding/types';
import { Public } from '../common/public.decorator';
import { DesignsService } from '../designs/designs.service';
import { WeddingsService } from './weddings.service';

/**
 * Read-only data for the public invitation page: the wedding plus its design. Only published
 * weddings are visible. Registered by PublicInvitationModule, which may depend on both the
 * weddings and the designs modules (designs already depends on weddings).
 */
@Public()
@Controller('public/weddings')
export class PublicWeddingsController {
  constructor(
    private readonly weddings: WeddingsService,
    private readonly designs: DesignsService,
  ) {}

  @Get(':slug')
  async get(@Param('slug') slug: string): Promise<PublicWeddingResponse> {
    const { weddingId, wedding } = await this.weddings.getPublished(slug);
    const design = await this.designs.findDocument(weddingId);
    // Hidden sections and elements are drafts of the couple; guests must not receive them at all.
    return { wedding: { ...wedding, design: design && { ...design, sections: visibleSections(design) } } };
  }
}
