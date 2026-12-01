import { type DesignDocument, designDocumentSchema, parseDesign, SAMPLE_DESIGN } from '@wedding/design-schema';
import { describe, expect, it } from 'vitest';
import {
  addImage,
  addWidget,
  WIDGET_SIZES,
  addSection,
  addShape,
  addText,
  cloneJson,
  collectIds,
  createId,
  duplicateElement,
  duplicateSection,
  findElement,
  moveLayer,
  moveSection,
  nudge,
  removeElement,
  removeSection,
  setGeometry,
  updateElement,
} from '../src';

function sample(): DesignDocument {
  return designDocumentSchema.parse(cloneJson(SAMPLE_DESIGN));
}

/** Every operation must leave a document the API would accept. */
function expectValid(doc: DesignDocument) {
  const result = parseDesign(doc);
  expect(result.success ? [] : result.issues).toEqual([]);
}

const order = (doc: DesignDocument, sectionIndex = 0) => doc.sections[sectionIndex]!.elements.map((e) => e.id);

describe('ids', () => {
  it('creates ids that are not taken yet', () => {
    const taken = new Set(['text-aaaaaa']);
    const values = ['aaaaaa', 'aaaaaa', 'bbbbbb'];
    expect(createId('text', taken, () => values.shift()!)).toBe('text-bbbbbb');
    expect(taken.has('text-bbbbbb')).toBe(true);
  });

  it('collects section and element ids', () => {
    expect(collectIds(sample())).toEqual(
      new Set(['cover', 'cover-label', 'cover-names', 'cover-divider', 'cover-guest', 'event', 'event-title', 'event-date', 'event-card', 'event-place']),
    );
  });
});

describe('adding elements', () => {
  it('adds centred text presets on top', () => {
    const doc = sample();
    const text = addText(doc, 'cover', 'script');
    expect(order(doc).at(-1)).toBe(text.id);
    expect(text.id).toMatch(/^text-/);
    expect(text.x + text.width / 2).toBe(doc.canvas.width / 2);
    expect(text.style).toMatchObject({ fontFamily: '$script', color: '$primary', textAlign: 'center' });
    expect(text.content).toContain('{{couple.groom.nickname}}');
    expectValid(doc);
  });

  it('adds shapes with sensible defaults', () => {
    const doc = sample();
    const line = addShape(doc, 'event', 'line');
    const rect = addShape(doc, 'event', 'rect');
    const ellipse = addShape(doc, 'event', 'ellipse');
    expect(line.stroke).toMatchObject({ color: '$accent', width: 4 });
    expect(rect).toMatchObject({ fill: '$secondary', borderRadius: 24 });
    expect(ellipse.width).toBe(ellipse.height);
    expectValid(doc);
  });

  it('adds an image', () => {
    const doc = sample();
    const image = addImage(doc, 'cover', 'https://example.com/foto.jpg', 'Foto');
    expect(image).toMatchObject({ type: 'image', fit: 'cover', alt: 'Foto' });
    expectValid(doc);
  });

  it('adds every kind of widget with valid starting content', () => {
    const doc = sample();
    for (const kind of Object.keys(WIDGET_SIZES) as Array<keyof typeof WIDGET_SIZES>) {
      const el = addWidget(doc, 'event', kind);
      expect(el).toMatchObject({ type: 'widget', widget: { kind }, ...WIDGET_SIZES[kind] });
      expect(el.id).toMatch(/^widget-/);
    }
    const gift = doc.sections[1]!.elements.find((e) => e.type === 'widget' && e.widget.kind === 'gift')!;
    expect(gift.type === 'widget' && gift.widget.kind === 'gift' && gift.widget.accounts).toHaveLength(1);
    expectValid(doc);
  });

  it('throws for an unknown section', () => {
    expect(() => addText(sample(), 'nope')).toThrow('Unknown section nope');
  });
});

describe('changing elements', () => {
  it('removes', () => {
    const doc = sample();
    expect(removeElement(doc, 'cover-guest')).toBe(true);
    expect(findElement(doc, 'cover-guest')).toBeUndefined();
    expect(removeElement(doc, 'cover-guest')).toBe(false);
  });

  it('duplicates above the original with a new id and offset', () => {
    const doc = sample();
    const copy = duplicateElement(doc, 'cover-label')!;
    const original = findElement(doc, 'cover-label')!.element;
    expect(order(doc).slice(0, 2)).toEqual(['cover-label', copy.id]);
    expect([copy.x - original.x, copy.y - original.y]).toEqual([24, 24]);
    expect(copy.id).not.toBe('cover-label');
    expectValid(doc);
  });

  it('moves layers and reports no-ops', () => {
    const doc = sample();
    expect(moveLayer(doc, 'cover-label', 'forward')).toBe(true);
    expect(order(doc)).toEqual(['cover-names', 'cover-label', 'cover-divider', 'cover-guest']);
    expect(moveLayer(doc, 'cover-label', 'front')).toBe(true);
    expect(order(doc).at(-1)).toBe('cover-label');
    expect(moveLayer(doc, 'cover-label', 'forward')).toBe(false);
    expect(moveLayer(doc, 'cover-label', 'back')).toBe(true);
    expect(order(doc)[0]).toBe('cover-label');
    expect(moveLayer(doc, 'cover-label', 'backward')).toBe(false);
  });

  it('updates with a typed mutator and sets geometry', () => {
    const doc = sample();
    updateElement(doc, 'cover-names', (el) => {
      if (el.type === 'text') el.style.fontSize = 140;
    });
    setGeometry(doc, 'cover-names', { x: 10, y: 20, width: 300, height: 100, rotation: -15 });
    expect(findElement(doc, 'cover-names')!.element).toMatchObject({ x: 10, y: 20, width: 300, rotation: -15, style: { fontSize: 140 } });
    expectValid(doc);
  });

  it('does not nudge locked elements', () => {
    const doc = sample();
    nudge(doc, 'cover-label', 5, -10);
    expect(findElement(doc, 'cover-label')!.element).toMatchObject({ x: 145, y: 550 });
    updateElement(doc, 'cover-label', (el) => (el.locked = true));
    nudge(doc, 'cover-label', 5, 5);
    expect(findElement(doc, 'cover-label')!.element).toMatchObject({ x: 145, y: 550 });
  });
});

describe('sections', () => {
  it('adds after a given section or at the end', () => {
    const doc = sample();
    const a = addSection(doc, 'gallery', 'cover')!;
    const b = addSection(doc)!;
    expect(doc.sections.map((s) => s.id)).toEqual(['cover', a.id, 'event', b.id]);
    expect(b.kind).toBe('custom');
    expectValid(doc);
  });

  it('duplicates with fresh ids everywhere', () => {
    const doc = sample();
    const copy = duplicateSection(doc, 'cover')!;
    expect(doc.sections[1]!.id).toBe(copy.id);
    expect(copy.elements).toHaveLength(4);
    expect(copy.elements.some((e) => e.id.startsWith('cover-'))).toBe(false);
    expect(collectIds(doc).size).toBe(10 + 5);
    expectValid(doc);
  });

  it('moves and refuses to leave the list', () => {
    const doc = sample();
    expect(moveSection(doc, 'event', -1)).toBe(true);
    expect(doc.sections.map((s) => s.id)).toEqual(['event', 'cover']);
    expect(moveSection(doc, 'event', -1)).toBe(false);
  });

  it('keeps at least one section', () => {
    const doc = sample();
    expect(removeSection(doc, 'cover')).toBe(true);
    expect(removeSection(doc, 'event')).toBe(false);
    expect(doc.sections).toHaveLength(1);
  });
});
