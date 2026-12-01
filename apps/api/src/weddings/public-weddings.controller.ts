import { Controller, Get, Param } from '@nestjs/common';
import { collectAssetIds, visibleSections } from '@wedding/design-schema';
import type { PublicWeddingResponse } from '@wedding/types';
import { Public } from '../common/public.decorator';
import { AssetsService } from '../assets/assets.service';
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
    private readonly assets: AssetsService,
  ) {}

  @Get(':slug')
  async get(@Param('slug') slug: string): Promise<PublicWeddingResponse> {
    const { weddingId, wedding } = await this.weddings.getPublished(slug);
    const stored = await this.designs.findDocument(weddingId);
    // Hidden sections and elements are drafts of the couple; guests must not receive them at all.
    const design = stored && { ...stored, sections: visibleSections(stored) };
    const assets = design ? await this.assets.urlMap(weddingId, collectAssetIds(design)) : {};
    return { wedding: { ...wedding, design, assets } };
  }
}
