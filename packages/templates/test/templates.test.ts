import { extractPlaceholders, findOrnament, isLibraryFont, ornamentIdOf, parseDesign, resolveFont } from '@wedding/design-schema';
import { describe, expect, it } from 'vitest';
import { buildTemplateDocument, findTemplate, searchTemplates, TEMPLATE_CATEGORIES, TEMPLATES } from '../src';

/** Placeholder paths the app fills (see buildPlaceholderData in @wedding/types). */
const PERSON_KEYS = ['name', 'fullName', 'nickname', 'father', 'mother', 'childOrder', 'instagram'];
const EVENT_KEYS = ['name', 'date', 'time', 'venue', 'address'];
const EVENT_KINDS = ['akad', 'pemberkatan', 'resepsi', 'ngunduh_mantu', 'lainnya'];
const KNOWN_PLACEHOLDERS = new Set([
  ...['groom', 'bride'].flatMap((role) => PERSON_KEYS.map((k) => `couple.${role}.${k}`)),
  ...EVENT_KINDS.flatMap((kind) => EVENT_KEYS.map((k) => `events.${kind}.${k}`)),
  'guest.name',
]);

const combos = TEMPLATES.flatMap((t) => t.variants.map((v) => [`${t.id}/${v.id}`, t, v.id] as const));

describe('template registry', () => {
  it('has unique template ids and at least one template per category', () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    for (const c of TEMPLATE_CATEGORIES) {
      expect(TEMPLATES.some((t) => t.category === c.id)).toBe(true);
    }
  });

  it('gives every template several variants with unique ids', () => {
    for (const t of TEMPLATES) {
      expect(t.variants.length).toBeGreaterThanOrEqual(3);
      expect(new Set(t.variants.map((v) => v.id)).size).toBe(t.variants.length);
    }
  });

  it('finds and searches', () => {
    expect(findTemplate('sekar-jagad')?.category).toBe('jawa');
    expect(findTemplate('nope')).toBeUndefined();
    expect(searchTemplates({ query: 'AKSARA' }).map((t) => t.id)).toEqual(['sekar-jagad']);
    expect(searchTemplates({ category: 'brutalism' }).map((t) => t.id)).toEqual(['beton']);
    expect(searchTemplates({ category: 'minimalis', query: 'neon' })).toEqual([]);
    expect(searchTemplates()).toHaveLength(TEMPLATES.length);
  });
});

describe.each(combos)('%s', (_label, template, variantId) => {
  const doc = buildTemplateDocument(template, variantId);

  it('is a valid design document', () => {
    const result = parseDesign(doc);
    expect(result.success ? [] : result.issues).toEqual([]);
  });

  it('only uses placeholders the app fills', () => {
    const used = doc.sections.flatMap((s) =>
      s.elements.flatMap((e) => (e.type === 'text' ? extractPlaceholders(e.content) : [])),
    );
    expect(used.filter((p) => !KNOWN_PLACEHOLDERS.has(p))).toEqual([]);
    // Every template greets the guest and names the couple.
    expect(used).toContain('guest.name');
    expect(used).toContain('couple.groom.nickname');
  });

  it('only uses fonts from the library', () => {
    const fonts = new Set<string>(Object.values(doc.theme.fonts));
    for (const s of doc.sections) {
      for (const e of s.elements) if (e.type === 'text') fonts.add(resolveFont(e.style.fontFamily, doc.theme));
    }
    expect([...fonts].filter((f) => !isLibraryFont(f))).toEqual([]);
  });

  it('keeps elements inside their section vertically', () => {
    const outside = doc.sections.flatMap((s) =>
      s.elements.filter((e) => e.y < 0 || e.y + e.height > s.height).map((e) => `${s.id}/${e.id}`),
    );
    expect(outside).toEqual([]);
  });

  it('only uses ornaments that exist', () => {
    const missing = doc.sections.flatMap((s) =>
      s.elements.flatMap((e) => {
        const id = e.type === 'image' ? ornamentIdOf(e.src) : null;
        return id !== null && !findOrnament(id) ? [`${s.id}/${e.id}: ${id}`] : [];
      }),
    );
    expect(missing).toEqual([]);
  });

  it('has unique element ids', () => {
    const ids = doc.sections.flatMap((s) => [s.id, ...s.elements.map((e) => e.id)]);
    expect(ids.length - new Set(ids).size).toBe(0);
  });

  it('uses theme tokens for every colour so variants recolour everything', () => {
    const literal = JSON.stringify(doc.sections).match(/"#[0-9a-fA-F]{3,8}"/g) ?? [];
    expect(literal).toEqual([]);
  });
});

describe('buildTemplateDocument', () => {
  it('returns independent copies', () => {
    const t = TEMPLATES[0]!;
    const a = buildTemplateDocument(t);
    const b = buildTemplateDocument(t);
    a.sections[0]!.elements[0]!.x = 999;
    expect(b.sections[0]!.elements[0]!.x).not.toBe(999);
  });

  it('uses the first variant by default and rejects unknown ones', () => {
    const t = TEMPLATES[0]!;
    expect(buildTemplateDocument(t).theme).toEqual(t.variants[0]!.theme);
    expect(() => buildTemplateDocument(t, 'nope')).toThrow('has no variant nope');
  });
});
