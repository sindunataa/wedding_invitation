import { NotFoundException } from '@nestjs/common';
import { designDocumentSchema, SAMPLE_DESIGN } from '@wedding/design-schema';
import { describe, expect, it, vi } from 'vitest';
import { PublicWeddingsController } from '../src/weddings/public-weddings.controller';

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

function setup(design: unknown) {
  const weddings = {
    getPublished: vi.fn(async (slug: string) => {
      if (slug !== 'rizky-aisyah') throw new NotFoundException('Undangan tidak ditemukan');
      return { weddingId: 'w-1', wedding: info };
    }),
  };
  const designs = { findDocument: vi.fn(async () => design) };
  const assets = { urlMap: vi.fn(async (_wid: string, ids: string[]) => Object.fromEntries(ids.map((id) => [id, { url: `https://cdn.test/${id}.webp`, width: 10, height: 10 }]))) };
  return { controller: new PublicWeddingsController(weddings as any, designs as any, assets as any), designs, assets };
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
});
