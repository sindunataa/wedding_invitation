import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THEME,
  fillOrnamentTemplate,
  findOrnament,
  imageElementSchema,
  ORNAMENT_VERSION,
  ORNAMENTS,
  ornamentColors,
  ornamentIdOf,
  ornamentSvg,
  ornamentUrl,
  parseOrnamentColors,
  shiftLightness,
  type Theme,
} from '../src';

const NIGHT: Theme = {
  ...DEFAULT_THEME,
  colors: { primary: '#E7D3A1', secondary: '#7F9870', accent: '#E8C55A', background: '#22203A', surface: '#2D2A48', text: '#EEE8F6', muted: '#A79DC0' },
};

describe('ornament registry', () => {
  it('has unique ids that fit the "ornament:<id>" pattern', () => {
    const ids = ORNAMENTS.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]{1,64}$/);
  });

  it('offers mirrored pairs for side ornaments', () => {
    expect(findOrnament('janur-kiri')).toMatchObject({ width: 380, height: 720 });
    expect(findOrnament('janur-kanan')?.name).toBe('Janur kuning (kanan)');
    expect(findOrnament('janur')).toBeUndefined();
    expect(findOrnament('gunungan')).toBeDefined();
  });

  it.each(ORNAMENTS.filter((o) => !o.file).map((o) => [o.id]))('draws %s as a well-formed SVG', (id) => {
    const svg = ornamentSvg(id)!;
    const info = findOrnament(id)!;
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg).toContain(`viewBox="0 0 ${info.width} ${info.height}"`);
    expect(svg).not.toMatch(/NaN|undefined|Infinity|<script/i);
    expect(svg.endsWith('</svg>')).toBe(true);
  });

  it('mirrors the "-kanan" copy and draws the same shapes', () => {
    const left = ornamentSvg('kupu-kupu-kiri')!;
    const right = ornamentSvg('kupu-kupu-kanan')!;
    expect(right).toContain('<g transform="translate(400 0) scale(-1 1)">');
    expect(right.length).toBeGreaterThan(left.length);
  });

  it('is drawn in the theme colours and stays the same between calls', () => {
    const colors = ornamentColors(NIGHT);
    expect(ornamentSvg('ranting-bunga-kiri', colors)).toContain('#e8c55a');
    expect(ornamentSvg('semak', colors)).toBe(ornamentSvg('semak', colors));
  });

  it('returns null for unknown ornaments', () => {
    expect(ornamentSvg('nope')).toBeNull();
  });

  it('lists traced artwork with its size and credit, served from files', () => {
    expect(findOrnament('damask-mahkota')).toEqual({ id: 'damask-mahkota', name: 'Mahkota damask', width: 600, height: 328, file: true, credit: 'Galarodio' });
    expect(ornamentSvg('damask-mahkota')).toBeNull();
    expect(findOrnament('janur-kiri')?.file).toBeUndefined();
  });

  it('fills the colour slots of traced artwork', () => {
    const colors = ornamentColors(NIGHT);
    expect(fillOrnamentTemplate('<g fill="{{flower}}"><path fill="{{dark}}"/></g>{{unknown}}', colors)).toBe(
      '<g fill="#e8c55a"><path fill="#2d2a48"/></g>{{unknown}}',
    );
  });

  it('fills lighter and darker shades of a slot', () => {
    const colors = { ...ornamentColors(NIGHT), flower: '#808080' };
    expect(fillOrnamentTemplate('{{flower+10}} {{flower-10}} {{flower+0}} {{flower+90}} {{flower-90}}', colors)).toBe(
      '#9a9a9a #676767 #808080 #ffffff #000000',
    );
    // hue and saturation stay
    expect(shiftLightness('#d4af37', 0)).toBe('#d4af37');
    expect(shiftLightness('#d4af37', -20)).toBe('#886f1d');
  });

  it('has a traced ornament set credited to its source', () => {
    const traced = ORNAMENTS.filter((o) => o.file);
    expect(traced.length).toBeGreaterThanOrEqual(48);
    expect(traced.every((o) => o.credit && o.width > 0 && o.height > 0)).toBe(true);
    expect(findOrnament('bingkai-antik')?.credit).toBe('Vecteezy');
    expect(findOrnament('barok-sulur-kiri')).toBeDefined();
    expect(findOrnament('barok-sulur-kanan')).toBeDefined();
  });
});

describe('ornament colours', () => {
  it('maps theme tokens and normalises hex values', () => {
    const c = ornamentColors({ ...DEFAULT_THEME, colors: { ...DEFAULT_THEME.colors, accent: '#AbC', surface: '#FFFFFFCC' } });
    expect(c.flower).toBe('#aabbcc');
    expect(c.light).toBe('#ffffff');
    expect(c.leaf).toBe(DEFAULT_THEME.colors.secondary.toLowerCase());
  });

  it('keeps "light" light on dark themes (surface and text swap)', () => {
    const c = ornamentColors(NIGHT);
    expect(c.light).toBe('#eee8f6');
    expect(c.dark).toBe('#2d2a48');
  });

  it('round-trips through the URL', () => {
    const url = ornamentUrl('janur-kiri', NIGHT);
    expect(url).toBe(`/ornaments/janur-kiri.svg?v=${ORNAMENT_VERSION}&c=7f9870-e8c55a-e7d3a1-a79dc0-eee8f6-2d2a48`);
    const param = url.split('&c=')[1]!;
    expect(parseOrnamentColors(param)).toEqual(ornamentColors(NIGHT));
  });

  it('rejects malformed colour parameters', () => {
    expect(parseOrnamentColors('')).toBeNull();
    expect(parseOrnamentColors('7f9870-e8c55a')).toBeNull();
    expect(parseOrnamentColors('7f9870-e8c55a-e7d3a1-a79dc0-eee8f6-zzzzzz')).toBeNull();
    expect(parseOrnamentColors('7f9870-e8c55a-e7d3a1-a79dc0-eee8f6-2d2a48"/><script>')).toBeNull();
  });
});

describe('ornament image sources', () => {
  const image = (src: string) =>
    imageElementSchema.safeParse({ id: 'img', type: 'image', x: 0, y: 0, width: 10, height: 10, src });

  it('accepts ornament references next to assets and https', () => {
    expect(image('ornament:janur-kiri').success).toBe(true);
    expect(image('asset:abc').success).toBe(true);
    expect(image('https://example.com/a.png').success).toBe(true);
  });

  it('rejects malformed ornament references', () => {
    expect(image('ornament:').success).toBe(false);
    expect(image('ornament:../x').success).toBe(false);
    expect(image('ornament:Janur').success).toBe(false);
  });

  it('reads the id back', () => {
    expect(ornamentIdOf('ornament:janur-kiri')).toBe('janur-kiri');
    expect(ornamentIdOf('asset:abc')).toBeNull();
    expect(ornamentIdOf(undefined)).toBeNull();
  });
});
