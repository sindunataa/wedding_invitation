import { NotFoundException } from '@nestjs/common';
import { designDocumentSchema, SAMPLE_DESIGN } from '@wedding/design-schema';
import { describe, expect, it, vi } from 'vitest';
import {
  InvitationPresenter,
  PublicPreviewsController,
  PublicWeddingsController,
} from '../src/weddings/public-weddings.controller';

const info = {
  slug: 'rizky-aisyah',
  title: 'Rizky & Aisyah',
  timezone: 'Asia/Jakarta' as const,
  couple: {
    groom: { fullName: 'Rizky', nickname: 'Rizky', fatherName: null, motherName: null, childOrder: null, instagram: null },
    bride: { fullName: 'Aisyah', nickname: 'Aisyah', fatherName: null, motherName: null, childOrder: null, instagram: null },
  },
  events: [],
};

function setup(design: unknown, mediaWishes = true) {
  const weddings = {
    getPublished: vi.fn(async (slug: string) => {
      if (slug !== 'rizky-aisyah') throw new NotFoundException('Undangan tidak ditemukan');
      return { weddingId: 'w-1', wedding: info };
    }),
    getPreview: vi.fn(async (token: string) => {
      if (token !== 'tok') throw new NotFoundException('Link pratinjau tidak berlaku');
      return { weddingId: 'w-1', wedding: { ...info, preview: true } };
    }),
  };
  const designs = { findDocument: vi.fn(async () => design) };
  const assets = { urlMap: vi.fn(async (_wid: string, ids: string[]) => Object.fromEntries(ids.map((id) => [id, { url: `https://cdn.test/${id}.webp`, width: 10, height: 10 }]))) };
  const plans = { allows: vi.fn(async () => mediaWishes) };
  const presenter = new InvitationPresenter(designs as any, assets as any, plans as any);
  return {
    controller: new PublicWeddingsController(weddings as any, presenter),
    previews: new PublicPreviewsController(weddings as any, presenter),
    designs,
    assets,
  };
}

describe('PublicWeddingsController', () => {
  it('returns the published wedding with its design', async () => {
    const doc = designDocumentSchema.parse(SAMPLE_DESIGN);
    const { controller, designs } = setup(doc);
    const res = await controller.get('rizky-aisyah');
    expect(res.wedding).toEqual({ ...info, design: doc, assets: {} });
    expect(designs.findDocument).toHaveBeenCalledWith('w-1');
  });

  it('strips hidden sections and elements', async () => {
    const doc = designDocumentSchema.parse(SAMPLE_DESIGN);
    doc.sections[1]!.hidden = true;
    doc.sections[0]!.elements[0]!.hidden = true;
    const { controller } = setup(doc);
    const design = (await controller.get('rizky-aisyah')).wedding.design!;
    expect(design.sections.map((s) => s.id)).toEqual(['cover']);
    expect(design.sections[0]!.elements.map((e) => e.id)).toEqual(['cover-names', 'cover-divider', 'cover-guest']);
  });

  it('offers writing only in the wishes form below the Premium plan', async () => {
    const doc = designDocumentSchema.parse({
      ...SAMPLE_DESIGN,
      sections: [{ id: 'w', kind: 'wishes', height: 1200, background: {}, elements: [
        { id: 'form', type: 'widget', x: 0, y: 0, width: 1080, height: 900, widget: { kind: 'wishes' } },
      ] }],
    });
    const widgetOf = (d: typeof doc) => (d.sections[0]!.elements[0] as { widget: Record<string, unknown> }).widget;
    const basic = (await setup(doc, false).controller.get('rizky-aisyah')).wedding.design!;
    expect(widgetOf(basic)).toMatchObject({ allowAudio: false, allowVideo: false });
    const premium = (await setup(doc, true).controller.get('rizky-aisyah')).wedding.design!;
    expect(widgetOf(premium)).toMatchObject({ allowAudio: true, allowVideo: true });
  });

  it('returns design null when the couple never opened the editor', async () => {
    const { controller, assets } = setup(null);
    const res = await controller.get('rizky-aisyah');
    expect(res.wedding.design).toBeNull();
    expect(res.wedding.assets).toEqual({});
    expect(assets.urlMap).not.toHaveBeenCalled();
  });

  it('resolves the uploaded images the visible design uses', async () => {
    const doc = designDocumentSchema.parse(SAMPLE_DESIGN);
    doc.sections[0]!.background.image = 'asset:bg';
    doc.sections[1]!.hidden = true;
    doc.sections[1]!.background.image = 'asset:hidden-bg';
    const { controller, assets } = setup(doc);
    const res = await controller.get('rizky-aisyah');
    expect(assets.urlMap).toHaveBeenCalledWith('w-1', ['bg']);
    expect(Object.keys(res.wedding.assets)).toEqual(['bg']);
  });

  it('404s for unknown or unpublished slugs without looking up a design', async () => {
    const { controller, designs } = setup(null);
    await expect(controller.get('tidak-ada')).rejects.toBeInstanceOf(NotFoundException);
    expect(designs.findDocument).not.toHaveBeenCalled();
  });

  it('serves a shared preview the same way, marked as preview', async () => {
    const doc = designDocumentSchema.parse(SAMPLE_DESIGN);
    const { previews } = setup(doc);
    const res = await previews.get('tok');
    expect(res.wedding).toEqual({ ...info, preview: true, design: doc, assets: {} });
    await expect(previews.get('nope')).rejects.toBeInstanceOf(NotFoundException);
  });
});
