import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { collectAssetIds, type DesignDocument } from '@wedding/design-schema';
import {
  type ApiErrorResponse,
  type DesignUsage,
  designUsage,
  PLAN_FEATURE_LABELS,
  type PlanFeature,
  planAllows,
  planFor,
  planIssues,
  PLANS,
  type WeddingPlan,
} from '@wedding/types';
import { PlansRepository } from './plans.repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 402 with the reasons listed, like the publish checklist (`errors[].path = "plan"`). */
export function planRequired(message: string, issues: string[] = []): HttpException {
  const body: ApiErrorResponse = {
    statusCode: HttpStatus.PAYMENT_REQUIRED,
    message,
    error: 'Payment Required',
    ...(issues.length > 0 && { errors: issues.map((issue) => ({ path: 'plan', message: issue })) }),
  };
  return new HttpException(body, HttpStatus.PAYMENT_REQUIRED);
}

/**
 * What a wedding's paid plan allows (see PLAN_LIMITS). Design limits are checked when publishing
 * and when a published design changes; features are checked where they are used.
 */
@Injectable()
export class PlansService {
  constructor(private readonly repo: PlansRepository) {}

  async usage(weddingId: string, document?: DesignDocument): Promise<DesignUsage> {
    const doc = document ?? (await this.repo.document(weddingId));
    if (!doc) return { videos: 0, galleryPhotos: 0, gift: false };
    const videos = await this.repo.videoIds(weddingId, collectAssetIds(doc).filter((id) => UUID.test(id)));
    return designUsage(doc, (ref) => ref.startsWith('asset:') && videos.has(ref.slice('asset:'.length)));
  }

  /** Refuses (402) a design that uses more than `plan` covers. */
  async assertDesignFits(weddingId: string, plan: WeddingPlan, document?: DesignDocument): Promise<void> {
    const issues = planIssues(await this.usage(weddingId, document), plan);
    if (issues.length > 0) {
      throw planRequired(`Desain melebihi isi paket ${PLANS[plan].name}. Sesuaikan desain atau upgrade paket.`, issues);
    }
  }

  /** For design changes: only a published invitation has to stay within its plan. */
  async assertPublishedDesignFits(weddingId: string, document: DesignDocument): Promise<void> {
    const wedding = await this.repo.wedding(weddingId);
    if (wedding?.status === 'published' && wedding.plan) {
      await this.assertDesignFits(weddingId, wedding.plan, document);
    }
  }

  async allows(weddingId: string, feature: PlanFeature): Promise<boolean> {
    return planAllows((await this.repo.wedding(weddingId))?.plan ?? null, feature);
  }

  async assertFeature(weddingId: string, feature: PlanFeature): Promise<void> {
    if (!(await this.allows(weddingId, feature))) {
      throw planRequired(`${PLAN_FEATURE_LABELS[feature]} tersedia mulai paket ${PLANS[planFor(feature)].name}.`);
    }
  }
}
