import { anim, line, rect, section, text, W } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Beton: brutalism. Raw blocks, thick black outlines, hard offset shadows, huge Archivo Black
 * capitals and monospace details. Animations are short and snappy.
 */

const FONTS = { heading: 'Archivo Black', body: 'Space Mono', script: 'Space Grotesk' };

const mono = { fontFamily: '$body', color: '$text', textAlign: 'left', lineHeight: 1.35 } as const;
const big = { fontFamily: '$heading', color: '$text', textAlign: 'left', lineHeight: 0.95, textTransform: 'uppercase' } as const;
const snap = (type: Parameters<typeof anim>[0], delay = 0) => anim(type, 450, delay, 'ease-in-out');

/** A block with a hard shadow: shadow rect first, the block on top. */
function block(id: string, x: number, y: number, w: number, h: number, fill: '$surface' | '$accent' | '$background' = '$surface') {
  return [
    rect(`${id}-shadow`, { x: x + 18, y: y + 18, w, h }, { fill: '$text' }),
    rect(id, { x, y, w, h }, { fill, stroke: { color: '$text', width: 8 } }),
  ];
}

function eventBlock(prefix: string, kind: 'akad' | 'resepsi', label: string, top: number) {
  return [
    ...block(`${prefix}-block`, 60, top, 940, 720),
    rect(`${prefix}-bar`, { x: 60, y: top, w: 940, h: 120 }, { fill: '$text' }),
    text(`${prefix}-label`, { x: 100, y: top + 30, w: 860 }, `[ ${label} ]`, { ...mono, fontSize: 44, fontWeight: 700, color: '$background' }, { animation: snap('slide-right') }),
    text(`${prefix}-date`, { x: 100, y: top + 170, w: 860 }, `{{events.${kind}.date}}`, { ...big, fontSize: 64 }, { animation: snap('slide-left', 100) }),
    text(`${prefix}-time`, { x: 100, y: top + 340, w: 860 }, `> {{events.${kind}.time}}`, { ...mono, fontSize: 36 }, { animation: snap('fade', 200) }),
    line(`${prefix}-rule`, { x: 100, y: top + 420, w: 860 }, '$text', 6),
    text(`${prefix}-venue`, { x: 100, y: top + 460, w: 860 }, `{{events.${kind}.venue}}`, { ...mono, fontSize: 38, fontWeight: 700, textTransform: 'uppercase' }, { animation: snap('fade', 250) }),
    text(`${prefix}-address`, { x: 100, y: top + 530, w: 860 }, `{{events.${kind}.address}}`, { ...mono, fontSize: 30, color: '$muted' }, { animation: snap('fade', 300) }),
  ];
}

function person(prefix: string, role: 'groom' | 'bride', no: string, label: string, top: number) {
  return [
    text(`${prefix}-no`, { x: 60, y: top, w: 960 }, `${no} / ${label}`, { ...mono, fontSize: 34, fontWeight: 700 }, { animation: snap('slide-right') }),
    text(`${prefix}-name`, { x: 60, y: top + 80, w: 960 }, `{{couple.${role}.name}}`, { ...big, fontSize: 96 }, { animation: anim('letters', 700, 100) }),
    text(`${prefix}-parents`, { x: 60, y: top + 330, w: 900 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...mono, fontSize: 30, color: '$muted' }, { animation: snap('fade', 200) }),
    line(`${prefix}-rule`, { x: 60, y: top + 480, w: 960 }, '$text', 8),
  ];
}

const MONOCHROME = { primary: '#111111', secondary: '#D9D6CF', accent: '#FFFFFF', background: '#F2F0EB', surface: '#FFFFFF', text: '#111111', muted: '#555555' };

export const brutalism: TemplateDefinition = {
  id: 'beton',
  name: 'Beton',
  category: 'brutalism',
  description: 'Blok mentah, garis tebal, bayangan keras, dan huruf raksasa. Berani dan jujur.',
  tags: ['brutalism', 'berani', 'modern', 'monospace', 'grafis'],
  variants: [
    { id: 'monokrom', name: 'Monokrom', theme: { colors: MONOCHROME, fonts: FONTS } },
    {
      id: 'kuning',
      name: 'Kuning Peringatan',
      theme: {
        colors: { primary: '#111111', secondary: '#111111', accent: '#FF2E63', background: '#FFE600', surface: '#FFFFFF', text: '#111111', muted: '#333333' },
        fonts: FONTS,
      },
    },
    {
      id: 'bata',
      name: 'Merah Bata',
      theme: {
        colors: { primary: '#B3401E', secondary: '#1A1A1A', accent: '#F2C14E', background: '#EDE3D6', surface: '#FFFFFF', text: '#1A1A1A', muted: '#4A4A4A' },
        fonts: FONTS,
      },
    },
    {
      id: 'biru-elektrik',
      name: 'Biru Elektrik',
      theme: {
        colors: { primary: '#0033FF', secondary: '#0A0A0A', accent: '#FF5A1F', background: '#E9EEF5', surface: '#FFFFFF', text: '#0A0A0A', muted: '#3A3F4A' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      rect('cover-bar', { x: 0, y: 0, w: W, h: 120 }, { fill: '$text' }),
      text('cover-bar-left', { x: 60, y: 38, w: 600 }, 'UNDANGAN // PERNIKAHAN', { ...mono, fontSize: 32, fontWeight: 700, color: '$background' }),
      text('cover-bar-right', { x: 620, y: 38, w: 400 }, 'NO. 001', { ...mono, fontSize: 32, fontWeight: 700, color: '$background', textAlign: 'right' }),
      text('cover-headline', { x: 60, y: 210, w: 960 }, 'Kami\nakan\nmenikah', { ...big, fontSize: 190, lineHeight: 0.88 }, { animation: anim('letters', 800, 100) }),
      rect('cover-sticker', { x: 520, y: 880, w: 500, h: 150 }, { fill: '$accent', stroke: { color: '$text', width: 6 }, rotation: -6, animation: snap('zoom-out', 600), parallax: -0.2 }),
      text('cover-sticker-text', { x: 540, y: 925, w: 460 }, '{{events.akad.date}}', { ...mono, fontSize: 30, fontWeight: 700, textAlign: 'center' }, { rotation: -6, animation: snap('zoom-out', 600), parallax: -0.2 }),
      ...block('cover-names-box', 60, 1110, 944, 420),
      text('cover-names', { x: 110, y: 1160, w: 860 }, '{{couple.groom.nickname}}\n+ {{couple.bride.nickname}}', { ...big, fontSize: 120 }, { animation: snap('slide-right', 300) }),
      text('cover-guest', { x: 60, y: 1640, w: 960 }, 'Kepada: {{guest.name}}', { ...mono, fontSize: 36, fontWeight: 700, textTransform: 'uppercase' }, { animation: snap('fade', 500) }),
      line('cover-rule', { x: 60, y: 1740, w: 960 }, '$text', 10),
      text('cover-scroll', { x: 60, y: 1780, w: 960 }, 'GULIR KE BAWAH ↓', { ...mono, fontSize: 28 }),
    ]),
    section('opening', 'opening', 1300, [
      text('opening-statement', { x: 60, y: 140, w: 960 }, 'Dengan memohon rahmat Tuhan Yang Maha Esa, kami mengundang Anda ke hari paling penting dalam hidup kami.', { ...big, fontSize: 76, lineHeight: 1.02, color: '$background' }, { animation: anim('letters', 900) }),
      text('opening-note', { x: 60, y: 1000, w: 960 }, '* HADIR. DOAKAN. RAYAKAN.', { ...mono, fontSize: 36, fontWeight: 700, color: '$accent' }, { animation: snap('slide-right', 300) }),
    ], '$text'),
    section('couple', 'couple', 1900, [
      text('couple-plus', { x: 600, y: 520, w: 460, h: 520 }, '+', { ...big, fontSize: 520, color: '$accent', textAlign: 'center', lineHeight: 0.8 }, { rotation: 12, parallax: 0.45, opacity: 0.9 }),
      ...person('groom', 'groom', '01', 'PRIA', 140),
      ...person('bride', 'bride', '02', 'WANITA', 1000),
    ]),
    section('event', 'event', 2000, [
      text('event-title', { x: 60, y: 100, w: 960 }, 'Jadwal', { ...big, fontSize: 150 }, { animation: anim('letters', 700) }),
      ...eventBlock('akad', 'akad', 'AKAD', 340),
      ...eventBlock('resepsi', 'resepsi', 'RESEPSI', 1180),
    ]),
    section('closing', 'closing', 1400, [
      text('closing-big', { x: 60, y: 160, w: 960 }, 'Sampai\njumpa!', { ...big, fontSize: 190, lineHeight: 0.88 }, { rotation: -4, animation: anim('letters', 800) }),
      ...block('closing-box', 60, 700, 944, 300, '$accent'),
      text('closing-text', { x: 100, y: 740, w: 860 }, 'TERIMA KASIH ATAS DOA & KEHADIRANNYA.\n— {{couple.groom.nickname}} + {{couple.bride.nickname}}', { ...mono, fontSize: 34, fontWeight: 700, lineHeight: 1.5 }, { animation: snap('slide-left', 200) }),
      rect('closing-bar', { x: 0, y: 1280, w: W, h: 120 }, { fill: '$text' }),
      text('closing-bar-text', { x: 60, y: 1318, w: 960 }, 'EOF', { ...mono, fontSize: 32, fontWeight: 700, color: '$background' }),
    ]),
  ],
};
