import { HttpException } from '@nestjs/common';
import { designDocumentSchema, SAMPLE_DESIGN } from '@wedding/design-schema';
import { describe, expect, it } from 'vitest';
import { PlansService } from '../src/plans/plans.service';

const W = '11111111-1111-4111-8111-111111111111';
const VID = '22222222-2222-4222-8222-222222222222';
const PHOTO = '33333333-3333-4333-8333-333333333333';

const doc = designDocumentSchema.parse({
  ...SAMPLE_DESIGN,
  sections: [{
    id: 's', kind: 'cover', height: 1920, background: { video: `asset:${VID}` },
    elements: [{ id: 'img', type: 'image', x: 0, y: 0, width: 100, height: 100, src: `asset:${PHOTO}` }],
  }],
});

function setup(wedding: { plan: 'basic' | 'premium' | 'exclusive' | null; status: 'draft' | 'published' }) {
  const repo = {
    wedding: async () => wedding,
    document: async () => doc,
    videoIds: async (_w: string, ids: string[]) => new Set(ids.filter((id) => id === VID)),
  };
  return new PlansService(repo as any);
}

const statusOf = (err: unknown) => (err as HttpException).getStatus();

describe('PlansService', () => {
  it('counts only uploaded videos as video', async () => {
    expect(await setup({ plan: 'basic', status: 'draft' }).usage(W)).toEqual({ videos: 1, galleryPhotos: 0, gift: false });
  });

  it('refuses a design over the plan with the reasons listed (402)', async () => {
    const err = await setup({ plan: 'basic', status: 'published' }).assertDesignFits(W, 'basic').catch((e: unknown) => e);
    expect(statusOf(err)).toBe(402);
    expect((err as HttpException).getResponse()).toMatchObject({
      errors: [{ path: 'plan', message: 'Video latar atau video di slot foto butuh paket Premium (paket Basic hanya foto)' }],
    });
    await expect(setup({ plan: 'premium', status: 'published' }).assertDesignFits(W, 'premium')).resolves.toBeUndefined();
  });

  it('checks design changes only for published invitations', async () => {
    await expect(setup({ plan: 'basic', status: 'draft' }).assertPublishedDesignFits(W, doc)).resolves.toBeUndefined();
    const err = await setup({ plan: 'basic', status: 'published' }).assertPublishedDesignFits(W, doc).catch((e: unknown) => e);
    expect(statusOf(err)).toBe(402);
  });

  it('names the plan a feature needs', async () => {
    const err = await setup({ plan: 'premium', status: 'published' }).assertFeature(W, 'checkin').catch((e: unknown) => e);
    expect(statusOf(err)).toBe(402);
    expect((err as HttpException).message).toBe('Buku tamu digital (check-in) tersedia mulai paket Eksklusif.');
    expect(await setup({ plan: null, status: 'draft' }).allows(W, 'gift')).toBe(false);
  });
});
