import { Controller, Get, Injectable, Param } from '@nestjs/common';
import { collectAssetIds, visibleSections } from '@wedding/design-schema';
import type { PublicWeddingInfo, PublicWeddingResponse } from '@wedding/types';
import { Public } from '../common/public.decorator';
import { AssetsService } from '../assets/assets.service';
import { PlansService } from '../plans/plans.service';
import { DesignsService } from '../designs/designs.service';
import { WeddingsService } from './weddings.service';

/** The wedding data plus its design as guests receive it. */
@Injectable()
export class InvitationPresenter {
  constructor(
    private readonly designs: DesignsService,
    private readonly assets: AssetsService,
    private readonly plans: PlansService,
  ) {}

  async present(weddingId: string, wedding: PublicWeddingInfo): Promise<PublicWeddingResponse> {
    const stored = await this.designs.findDocument(weddingId);
    // Hidden sections and elements are drafts of the couple; guests must not receive them at all.
    const design = stored && { ...stored, sections: visibleSections(stored) };
    // Voice/video wishes come with Premium: below it the form offers writing only.
    if (design && !(await this.plans.allows(weddingId, 'mediaWishes'))) {
      design.sections = design.sections.map((section) => ({
        ...section,
        elements: section.elements.map((el) =>
          el.type === 'widget' && el.widget.kind === 'wishes'
            ? { ...el, widget: { ...el.widget, allowAudio: false, allowVideo: false } }
            : el,
        ),
      }));
    }
    const assets = design ? await this.assets.urlMap(weddingId, collectAssetIds(design)) : {};
    return { wedding: { ...wedding, design, assets } };
  }
}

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
    private readonly presenter: InvitationPresenter,
  ) {}

  @Get(':slug')
  async get(@Param('slug') slug: string): Promise<PublicWeddingResponse> {
    const { weddingId, wedding } = await this.weddings.getPublished(slug);
    return this.presenter.present(weddingId, wedding);
  }
}

/** Shared preview links (/pratinjau/<token>): any status, marked `preview`. */
@Public()
@Controller('public/previews')
export class PublicPreviewsController {
  constructor(
    private readonly weddings: WeddingsService,
    private readonly presenter: InvitationPresenter,
  ) {}

  @Get(':token')
  async get(@Param('token') token: string): Promise<PublicWeddingResponse> {
    const { weddingId, wedding } = await this.weddings.getPreview(token);
    return this.presenter.present(weddingId, wedding);
  }
}
