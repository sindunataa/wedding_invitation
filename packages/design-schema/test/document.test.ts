import { describe, expect, it } from 'vitest';
import {
  createEmptyDesign,
  DEFAULT_THEME,
  designDocumentSchema,
  openingOf,
  parseDesign,
  SAMPLE_DESIGN,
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
