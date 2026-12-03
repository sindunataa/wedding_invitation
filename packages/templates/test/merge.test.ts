import { type DesignDocument, designDocumentSchema, elementSchema, parseDesign, SAMPLE_DESIGN } from '@wedding/design-schema';
import { describe, expect, it } from 'vitest';
import { applyTemplateTo, buildTemplateDocument, detectTemplate, findTemplate } from '../src';

const jawa = findTemplate('sekar-jagad')!;
const huruf = findTemplate('huruf')!;

const widget = (id: string, kind: string, y = 100, extra: Record<string, unknown> = {}) =>
  elementSchema.parse({ id, type: 'widget', x: 90, y, width: 900, height: 400, widget: { kind, ...extra } });

/** Sekar Jagad + what a couple typically adds: a gallery section, a free section, music on the cover. */
function decorated(): DesignDocument {
  const doc = buildTemplateDocument(jawa, 'sogan');
  doc.sections.find((s) => s.id === 'cover')!.elements.push(widget('music', 'music', 1700, { autoplay: true }));
  doc.sections.find((s) => s.id === 'couple')!.elements.push(
    elementSchema.parse({ id: 'groom-photo', type: 'image', x: 370, y: 280, width: 340, height: 340, src: 'asset:abc' }),
  );
  const closing = doc.sections.findIndex((s) => s.kind === 'closing');
  doc.sections.splice(
    closing,
    0,
    { id: 'galeri', kind: 'gallery', height: 1200, hidden: false, background: { imageFit: 'cover', color: '$surface' }, elements: [widget('gallery-widget', 'gallery')] },
    { id: 'lokasi', kind: 'custom', height: 1000, hidden: false, background: { imageFit: 'cover' }, elements: [widget('map-widget', 'map')] },
  );
  return designDocumentSchema.parse(doc);
}

const ids = (doc: DesignDocument) => doc.sections.map((s) => s.id);
const valid = (doc: DesignDocument) => {
  const r = parseDesign(doc);
  expect(r.success ? [] : r.issues).toEqual([]);
};

describe('detectTemplate', () => {
  it('reads the recorded source', () => {
    expect(detectTemplate(buildTemplateDocument(huruf))?.id).toBe('huruf');
  });

  it('recognises older designs by their element ids', () => {
    const doc = decorated();
    delete doc.source;
    expect(detectTemplate(doc)?.id).toBe('sekar-jagad');
    expect(detectTemplate(designDocumentSchema.parse(SAMPLE_DESIGN))).toBeUndefined();
  });
});

describe('applyTemplateTo', () => {
  it('only recolours when the template stays the same', () => {
    const before = decorated();
    const { document, themeOnly } = applyTemplateTo(before, jawa, 'wulung');
    expect(themeOnly).toBe(true);
    expect(ids(document)).toEqual(ids(before));
    expect(document.sections.flatMap((s) => s.elements.map((e) => e.id))).toContain('groom-photo');
    expect(document.theme.colors.background).toBe('#141833');
    expect(document.source).toEqual({ templateId: 'sekar-jagad', variantId: 'wulung' });
    valid(document);
  });

  it('also recolours older designs without a recorded source', () => {
    const before = decorated();
    delete before.source;
    expect(applyTemplateTo(before, jawa, 'ijo-pupus').themeOnly).toBe(true);
  });

  it('keeps added sections and moves widgets when switching template', () => {
    const { document, kept, themeOnly } = applyTemplateTo(decorated(), huruf, 'malam');
    expect(themeOnly).toBe(false);
    expect(ids(document)).toEqual(['cover', 'opening', 'couple', 'event', 'galeri', 'lokasi', 'closing']);
    expect(kept).toEqual({ sections: 2, widgets: 1 });
    // Music moved to the new cover; the photo made for the old frame did not.
    const cover = document.sections.find((s) => s.id === 'cover')!;
    expect(cover.elements.some((e) => e.id === 'music')).toBe(true);
    expect(document.sections.flatMap((s) => s.elements.map((e) => e.id))).not.toContain('groom-photo');
    expect(document.theme.fonts.heading).toBe('Syne');
    valid(document);
  });

  it('keeps moved widgets inside shorter sections', () => {
    const before = decorated();
    before.sections.find((s) => s.id === 'cover')!.elements.push(widget('tall', 'countdown', 1800));
    const { document } = applyTemplateTo(before, huruf, 'malam');
    const cover = document.sections.find((s) => s.id === 'cover')!;
    const tall = cover.elements.find((e) => e.id === 'tall')!;
    expect(tall.y + tall.height).toBeLessThanOrEqual(cover.height);
  });

  it('renames kept ids that clash with the new template', () => {
    const before = decorated();
    before.sections.find((s) => s.id === 'galeri')!.elements[0]!.id = 'cover-groom'; // an id Huruf uses
    const { document } = applyTemplateTo(before, huruf, 'malam');
    const all = document.sections.flatMap((s) => [s.id, ...s.elements.map((e) => e.id)]);
    expect(new Set(all).size).toBe(all.length);
    expect(all).toContain('cover-groom-2');
    valid(document);
  });

  it("follows each template's presentation unless the couple changed it", () => {
    const sinema = findTemplate('sinema')!;
    const laras = findTemplate('laras')!;
    const cinematic = applyTemplateTo(decorated(), sinema, 'senja').document;
    expect(cinematic.presentation).toEqual({ mode: 'slides', desktop: 'split', menu: true });
    // Untouched: switching on gives the next template's default (Laras scrolls, centred).
    expect(applyTemplateTo(cinematic, laras, 'marun').document.presentation).toBeUndefined();
    // Changed by the couple: kept.
    const chosen = { ...cinematic, presentation: { mode: 'scroll' as const, desktop: 'split' as const, menu: true } };
    expect(applyTemplateTo(chosen, laras, 'marun').document.presentation).toEqual({ mode: 'scroll', desktop: 'split', menu: true });
    valid(applyTemplateTo(chosen, laras, 'marun').document);
  });

  it('keeps the opening screen setting across templates', () => {
    const doc = decorated();
    doc.opening = { enabled: false, buttonText: 'Silakan masuk' };
    expect(applyTemplateTo(doc, huruf, 'malam').document.opening).toEqual(doc.opening);
    expect(applyTemplateTo(doc, huruf, 'malam', { keepContent: false }).document.opening).toEqual(doc.opening);
    expect(applyTemplateTo(doc, jawa, 'wulung').document.opening).toEqual(doc.opening);
  });

  it("fills the template's own widgets instead of stacking a second copy", () => {
    const doc = decorated();
    const gallery = doc.sections.find((s) => s.id === 'galeri')!.elements[0]!;
    if (gallery.type === 'widget' && gallery.widget.kind === 'gallery') gallery.widget.images = ['asset:p1', 'asset:p2'];
    const music = doc.sections.find((s) => s.id === 'cover')!.elements.find((e) => e.id === 'music')!;
    if (music.type === 'widget' && music.widget.kind === 'music') music.widget.src = 'asset:song';

    const result = applyTemplateTo(doc, findTemplate('taman-sari')!, 'lilac');
    const widgets = (kind: string) =>
      result.document.sections.flatMap((s) => s.elements.filter((e) => e.type === 'widget' && e.widget.kind === kind));
    expect(widgets('gallery')).toHaveLength(1);
    expect(widgets('gallery')[0]).toMatchObject({ id: 'ts-gallery-widget', widget: { images: ['asset:p1', 'asset:p2'] } });
    expect(widgets('music')).toHaveLength(1);
    expect(widgets('music')[0]).toMatchObject({ id: 'ts-music', x: 910, widget: { src: 'asset:song' } });
    // The free "lokasi" section stays, its map too, next to the template's own map.
    expect(ids(result.document)).toContain('lokasi');
    expect(result.kept).toEqual({ sections: 1, widgets: 2 });
    valid(result.document);
  });

  it("drops the old template's own custom pages but keeps the couple's", () => {
    const before = buildTemplateDocument(findTemplate('sinema')!);
    before.sections.splice(2, 0, { id: 'kata-kami', kind: 'custom', height: 800, hidden: false, background: { imageFit: 'cover' }, elements: [] });
    const tajuk = findTemplate('tajuk')!;
    const { document } = applyTemplateTo(designDocumentSchema.parse(before), tajuk, null);
    expect(ids(document).filter((id) => id.startsWith('couple-bride'))).toEqual(['couple-bride']);
    expect(ids(document)).toContain('kata-kami');
    expect(document.sections).toHaveLength(tajuk.sections.length + 1);
    valid(document);
  });

  it('replaces everything when asked, or when there is no design yet', () => {
    expect(ids(applyTemplateTo(decorated(), huruf, 'malam', { keepContent: false }).document)).toEqual([
      'cover', 'opening', 'couple', 'event', 'closing',
    ]);
    expect(applyTemplateTo(decorated(), jawa, 'wulung', { keepContent: false }).themeOnly).toBe(false);
    expect(applyTemplateTo(null, huruf, null).document.source).toEqual({ templateId: 'huruf', variantId: 'malam' });
  });
});
