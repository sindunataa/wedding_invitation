import { describe, expect, it } from 'vitest';
import {
  collectAssetIds,
  createEmptyDesign,
  DEFAULT_THEME,
  designDocumentSchema,
  openingOf,
  parseDesign,
  presentationOf,
  SAMPLE_DESIGN,
  GALLERY_LAYOUTS,
  widgetSchema,
} from '../src';

/** Deep copy of the sample so each test can mutate freely. */
function sample(): any {
  return JSON.parse(JSON.stringify(SAMPLE_DESIGN));
}

function issuePaths(input: unknown): string[] {
  const result = parseDesign(input);
  expect(result.success).toBe(false);
  return result.success ? [] : result.issues.map((i) => i.path);
}

describe('designDocumentSchema', () => {
  it('accepts the sample design and fills defaults', () => {
    const result = parseDesign(sample());
    expect(result.success).toBe(true);
    if (!result.success) return;

    const names = result.data.sections[0]!.elements[1]!;
    expect(names.rotation).toBe(0);
    expect(names.opacity).toBe(1);
    expect(names.locked).toBe(false);
    expect(names.hidden).toBe(false);
    if (names.type !== 'text') throw new Error('expected text element');
    expect(names.style.fontWeight).toBe(400);
    expect(names.animation).toEqual({
      type: 'zoom-in',
      duration: 1000,
      delay: 400,
      easing: 'ease-out',
    });

    // Text style falls back to theme tokens.
    const guest = result.data.sections[0]!.elements[3]!;
    if (guest.type !== 'text') throw new Error('expected text element');
    expect(guest.style.fontFamily).toBe('$body');
    expect(guest.style.color).toBe('$text');
  });

  it('accepts the empty design from the factory', () => {
    expect(designDocumentSchema.safeParse(createEmptyDesign()).success).toBe(true);
  });

  it('defaults the canvas width to 1080', () => {
    const doc = sample();
    delete doc.canvas;
    const result = parseDesign(doc);
    expect(result.success && result.data.canvas.width).toBe(1080);
  });

  it('round-trips: parsed output parses again unchanged', () => {
    const first = designDocumentSchema.parse(sample());
    const second = designDocumentSchema.parse(JSON.parse(JSON.stringify(first)));
    expect(second).toEqual(first);
  });

  it('rejects an unknown schema version', () => {
    const doc = sample();
    doc.version = 2;
    expect(issuePaths(doc)).toContain('version');
  });

  it('rejects a document without sections', () => {
    const doc = sample();
    doc.sections = [];
    expect(issuePaths(doc)).toContain('sections');
  });

  it('rejects duplicate ids across sections and elements', () => {
    const doc = sample();
    doc.sections[1].elements[0].id = 'cover-names';
    const result = parseDesign(doc);
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.issues).toEqual([
      {
        path: 'sections.1.elements.0.id',
        message: 'id "cover-names" dipakai dua kali (juga di sections[0].elements[1])',
      },
    ]);
  });

  it('rejects an element id that clashes with a section id', () => {
    const doc = sample();
    doc.sections[1].elements[0].id = 'cover';
    expect(issuePaths(doc)).toEqual(['sections.1.elements.0.id']);
  });

  it('rejects an unknown element type', () => {
    const doc = sample();
    doc.sections[0].elements[0].type = 'video';
    expect(issuePaths(doc)).toContain('sections.0.elements.0.type');
  });

  it('rejects non-positive width', () => {
    const doc = sample();
    doc.sections[0].elements[0].width = 0;
    expect(issuePaths(doc)).toContain('sections.0.elements.0.width');
  });

  it.each(['red', '#12', '#GGGGGG', '$gold', 'primary'])('rejects color %s', (color) => {
    const doc = sample();
    doc.sections[0].elements[0].style.color = color;
    expect(issuePaths(doc)).toContain('sections.0.elements.0.style.color');
  });

  it.each(['#fff', '#FFFFFF', '#ffffff80', '$primary', '$muted'])('accepts color %s', (color) => {
    const doc = sample();
    doc.sections[0].elements[0].style.color = color;
    expect(parseDesign(doc).success).toBe(true);
  });

  it('rejects a font that looks like an unknown theme token', () => {
    const doc = sample();
    doc.sections[0].elements[0].style.fontFamily = '$display';
    expect(issuePaths(doc)).toContain('sections.0.elements.0.style.fontFamily');
  });

  it.each([
    ['asset:abc_123', true],
    ['https://cdn.example.com/a.jpg', true],
    ['http://cdn.example.com/a.jpg', false],
    ['r2://weddings/1/a.jpg', false],
    ['asset:', false],
  ])('image src %s valid=%s', (src, valid) => {
    const doc = sample();
    doc.sections[0].elements.push({
      id: 'photo',
      type: 'image',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      src,
    });
    expect(parseDesign(doc).success).toBe(valid);
  });

  it('rejects a crop rectangle outside the image', () => {
    const doc = sample();
    doc.sections[0].elements.push({
      id: 'photo',
      type: 'image',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      src: 'asset:p1',
      crop: { x: 0.5, y: 0, width: 0.6, height: 1 },
    });
    expect(parseDesign(doc).success).toBe(false);
  });

  it('keeps the default theme intact when the factory output is mutated', () => {
    const doc = createEmptyDesign();
    doc.theme.colors.primary = '#000000';
    expect(DEFAULT_THEME.colors.primary).toBe('#8B7355');
  });
});

describe('opening screen', () => {
  it('is on with the default button text when a design has no setting', () => {
    expect(openingOf(createEmptyDesign())).toEqual({ enabled: true, buttonText: 'Buka Undangan' });
  });

  it('reads the saved setting and falls back to the default for a blank text', () => {
    const doc = designDocumentSchema.parse({ ...sample(), opening: { enabled: false, buttonText: '  ' } });
    expect(openingOf(doc)).toEqual({ enabled: false, buttonText: 'Buka Undangan' });
    expect(openingOf({ opening: { enabled: true, buttonText: 'Buka' } })).toEqual({ enabled: true, buttonText: 'Buka' });
  });

  it('rejects overly long button texts', () => {
    expect(issuePaths({ ...sample(), opening: { enabled: true, buttonText: 'x'.repeat(41) } })).toContain('opening.buttonText');
  });
});

describe('presentation and video backgrounds', () => {
  const A = 'asset:7b6f3f0e-2c1a-4d7e-9f3b-1a2b3c4d5e6f';
  const B = 'asset:8c7a4b1f-3d2b-4e8f-8a4c-2b3c4d5e6f70';

  it('defaults to scrolling, centred (also for designs saved before the setting)', () => {
    expect(presentationOf(sample())).toEqual({ mode: 'scroll', desktop: 'center', sideMedia: undefined, menu: true });
    const parsed = designDocumentSchema.parse({ ...sample(), presentation: { mode: 'slides' } });
    expect(presentationOf(parsed)).toEqual({ mode: 'slides', desktop: 'center', sideMedia: undefined, menu: true });
    expect(presentationOf(designDocumentSchema.parse({ ...sample(), presentation: { menu: false } })).menu).toBe(false);
  });

  it('validates the mode, the layout and the side media reference', () => {
    expect(issuePaths({ ...sample(), presentation: { mode: 'carousel' } })).toContain('presentation.mode');
    expect(designDocumentSchema.safeParse({ ...sample(), presentation: { mode: 'horizontal' } }).success).toBe(true);
    expect(issuePaths({ ...sample(), presentation: { desktop: 'left' } })).toContain('presentation.desktop');
    expect(issuePaths({ ...sample(), presentation: { sideMedia: 'ornament:foto' } })).toContain('presentation.sideMedia');
    expect(issuePaths({ ...sample(), presentation: { sideMedia: 'http://contoh.id/video.mp4' } })).toContain('presentation.sideMedia');
  });

  it('accepts a background video and counts it, and the side media, as used assets', () => {
    const doc = sample();
    doc.sections[0].background = { video: A, image: B, imageFit: 'cover' };
    doc.presentation = { mode: 'slides', desktop: 'split', sideMedia: A };
    const parsed = designDocumentSchema.parse(doc);
    expect(parsed.sections[0]!.background.video).toBe(A);
    expect(collectAssetIds(parsed)).toEqual(expect.arrayContaining([A.slice(6), B.slice(6)]));
    expect(issuePaths({ ...sample(), sections: [{ ...sample().sections[0], background: { video: 'ornament:foto' } }] })).toContain('sections.0.background.video');
  });
});

describe('gallery widget', () => {
  it('defaults to a grid without autoplay, so older designs keep their look', () => {
    expect(widgetSchema.parse({ kind: 'gallery' })).toMatchObject({ layout: 'grid', columns: 2, autoplay: false, images: [] });
  });
  it('accepts every layout and nothing else', () => {
    for (const layout of GALLERY_LAYOUTS) expect(widgetSchema.safeParse({ kind: 'gallery', layout }).success).toBe(true);
    expect(widgetSchema.safeParse({ kind: 'gallery', layout: 'masonry' }).success).toBe(false);
  });
});

describe('stream, video and dress code widgets', () => {
  it('start with sensible content', () => {
    expect(widgetSchema.parse({ kind: 'stream' })).toMatchObject({ kind: 'stream', url: '', event: 'akad', buttonText: 'Tonton Siaran Langsung' });
    expect(widgetSchema.parse({ kind: 'video' })).toEqual({ kind: 'video', url: '', caption: '' });
    expect(widgetSchema.parse({ kind: 'dresscode' })).toMatchObject({ colors: ['$primary', '$secondary', '$accent'] });
  });

  it('only take https links', () => {
    expect(widgetSchema.safeParse({ kind: 'stream', url: 'https://youtube.com/live/abc' }).success).toBe(true);
    expect(widgetSchema.safeParse({ kind: 'stream', url: 'http://contoh.id' }).success).toBe(false);
    expect(widgetSchema.safeParse({ kind: 'video', url: 'javascript:alert(1)' }).success).toBe(false);
  });

  it('take 1 to 8 colours, tokens or hex', () => {
    expect(widgetSchema.safeParse({ kind: 'dresscode', colors: ['#8a5a3b', '$accent'] }).success).toBe(true);
    expect(widgetSchema.safeParse({ kind: 'dresscode', colors: [] }).success).toBe(false);
    expect(widgetSchema.safeParse({ kind: 'dresscode', colors: Array(9).fill('#000000') }).success).toBe(false);
  });
});
