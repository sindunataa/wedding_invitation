import { describe, expect, it } from 'vitest';
import { collectAssetIds, cqw, designDocumentSchema, elementBoxStyle, SAMPLE_DESIGN, usedFontFamilies, visibleSections } from '../src';

const sample = () => designDocumentSchema.parse(JSON.parse(JSON.stringify(SAMPLE_DESIGN)));

describe('render helpers', () => {
  it('converts design units to container width units', () => {
    expect(cqw(1080, 1080)).toBe('100cqw');
    expect(cqw(540, 1080)).toBe('50cqw');
    expect(cqw(100, 1080)).toBe('9.2593cqw');
    expect(cqw(1920, 1080)).toBe('177.7778cqw');
  });

  it('positions an element box and rotates it around its centre', () => {
    expect(elementBoxStyle({ x: 140, y: 560, width: 800, height: 60, rotation: 0 }, 1080)).toEqual({
      left: '12.963cqw',
      top: '51.8519cqw',
      width: '74.0741cqw',
      height: '5.5556cqw',
    });
    expect(elementBoxStyle({ x: 0, y: 0, width: 10, height: 10, rotation: -15 }, 1080).transform).toBe('rotate(-15deg)');
  });

  it('drops hidden sections and elements', () => {
    const doc = sample();
    doc.sections[1]!.hidden = true;
    doc.sections[0]!.elements[0]!.hidden = true;
    const visible = visibleSections(doc);
    expect(visible.map((s) => s.id)).toEqual(['cover']);
    expect(visible[0]!.elements.map((e) => e.id)).toEqual(['cover-names', 'cover-divider', 'cover-guest']);
    // The document itself is untouched.
    expect(doc.sections[0]!.elements).toHaveLength(4);
  });

  it('lists the fonts in use through the theme', () => {
    expect(usedFontFamilies(sample())).toEqual(['Great Vibes', 'Lato', 'Playfair Display']);
  });

  it('collects asset ids from images and backgrounds', () => {
    const doc = sample();
    doc.sections[0]!.background.image = 'asset:bg-1';
    doc.sections[0]!.elements.push(
      { id: 'p1', type: 'image', x: 0, y: 0, width: 10, height: 10, rotation: 0, opacity: 1, locked: false, hidden: false, src: 'asset:photo-1', alt: '', fit: 'cover', borderRadius: 0 },
      { id: 'p2', type: 'image', x: 0, y: 0, width: 10, height: 10, rotation: 0, opacity: 1, locked: false, hidden: false, src: 'https://example.com/a.jpg', alt: '', fit: 'cover', borderRadius: 0 },
      { id: 'p3', type: 'image', x: 0, y: 0, width: 10, height: 10, rotation: 0, opacity: 1, locked: false, hidden: false, src: 'asset:photo-1', alt: '', fit: 'cover', borderRadius: 0 },
    );
    expect(collectAssetIds(doc)).toEqual(['bg-1', 'photo-1']);
  });
});
