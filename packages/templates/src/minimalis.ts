import { anim, cx, orn, rect, section, text } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Sunyi: minimalist. Generous white space, hairlines and a few hand-drawn line-art sprigs (traced
 * artwork, in the theme's primary colour), light serif names with small spaced caps, slow blur-in
 * reveals and barely-there parallax.
 */

const FONTS = { heading: 'Cormorant Garamond', body: 'Jost', script: 'Cormorant Garamond' };

const caps = { fontFamily: '$body', fontSize: 26, color: '$muted', letterSpacing: 10, textTransform: 'uppercase' } as const;
const serif = { fontFamily: '$heading', color: '$primary', fontWeight: 300, lineHeight: 1.05 } as const;
const body = { fontFamily: '$body', color: '$text', fontWeight: 300, lineHeight: 1.6 } as const;
const slow = (type: Parameters<typeof anim>[0], delay = 0) => anim(type, 1500, delay, 'ease-out');

/** A thin vertical hairline (a 2-unit wide rectangle). */
const vline = (id: string, y: number, h: number, parallax?: number) =>
  rect(id, { x: cx(2), y, w: 2, h }, { fill: '$accent', parallax });

function eventBlock(prefix: string, kind: 'akad' | 'resepsi', label: string, top: number) {
  return [
    text(`${prefix}-label`, { x: cx(800), y: top, w: 800 }, label, caps, { animation: slow('fade') }),
    text(`${prefix}-date`, { x: cx(900), y: top + 80, w: 900 }, `{{events.${kind}.date}}`, { ...serif, fontSize: 64 }, { animation: slow('blur-in', 150) }),
    text(`${prefix}-time`, { x: cx(800), y: top + 190, w: 800 }, `{{events.${kind}.time}}`, { ...body, fontSize: 32 }, { animation: slow('fade', 300) }),
    text(`${prefix}-venue`, { x: cx(800), y: top + 290, w: 800 }, `{{events.${kind}.venue}}`, { ...body, fontSize: 32, fontWeight: 500 }, { animation: slow('fade', 400) }),
    text(`${prefix}-address`, { x: cx(720), y: top + 350, w: 720 }, `{{events.${kind}.address}}`, { ...body, fontSize: 28, color: '$muted' }, { animation: slow('fade', 500) }),
  ];
}

function person(prefix: string, role: 'groom' | 'bride', top: number) {
  return [
    text(`${prefix}-name`, { x: cx(940), y: top, w: 940 }, `{{couple.${role}.name}}`, { ...serif, fontSize: 80 }, { animation: slow('blur-in') }),
    text(`${prefix}-parents`, { x: cx(800), y: top + 150, w: 800 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...body, fontSize: 28, color: '$muted' }, { animation: slow('fade', 300) }),
    text(`${prefix}-ig`, { x: cx(600), y: top + 300, w: 600 }, `{{couple.${role}.instagram}}`, { ...caps, fontSize: 24, letterSpacing: 4 }, { animation: slow('fade', 450) }),
  ];
}

export const minimalis: TemplateDefinition = {
  id: 'sunyi',
  name: 'Sunyi',
  category: 'minimalis',
  description: 'Ruang lapang, garis rambut, dan huruf serif tipis. Tenang dan elegan.',
  tags: ['minimalis', 'elegan', 'bersih', 'serif', 'netral'],
  variants: [
    {
      id: 'gading',
      name: 'Putih Gading',
      theme: {
        colors: { primary: '#2B2B2B', secondary: '#E9E4DC', accent: '#B9A99A', background: '#FAF8F4', surface: '#FFFFFF', text: '#2B2B2B', muted: '#8A8580' },
        fonts: FONTS,
      },
    },
    {
      id: 'sage',
      name: 'Sage',
      theme: {
        colors: { primary: '#4E6B4E', secondary: '#E1E8DC', accent: '#9DB09A', background: '#F3F5F0', surface: '#FFFFFF', text: '#2F3A2F', muted: '#7D8A7A' },
        fonts: FONTS,
      },
    },
    {
      id: 'abu-hangat',
      name: 'Abu Hangat',
      theme: {
        colors: { primary: '#5B524A', secondary: '#E2DED8', accent: '#B5ADA4', background: '#F1EFEC', surface: '#FAF9F7', text: '#33302C', muted: '#8F8A84' },
        fonts: FONTS,
      },
    },
    {
      id: 'biru-kabut',
      name: 'Biru Kabut',
      theme: {
        colors: { primary: '#3E5368', secondary: '#DDE5EC', accent: '#9FB1C2', background: '#F2F5F8', surface: '#FFFFFF', text: '#26323E', muted: '#7E8A96' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      vline('cover-line-top', 120, 260, 0.2),
      text('cover-label', { x: cx(900), y: 470, w: 900 }, 'The Wedding of', caps, { animation: slow('fade') }),
      text('cover-groom', { x: cx(980), y: 580, w: 980 }, '{{couple.groom.nickname}}', { ...serif, fontSize: 150 }, { animation: slow('blur-in', 200) }),
      text('cover-and', { x: cx(300), y: 780, w: 300 }, 'dan', { ...serif, fontSize: 70, fontStyle: 'italic', color: '$accent' }, { animation: slow('fade', 500) }),
      text('cover-bride', { x: cx(980), y: 900, w: 980 }, '{{couple.bride.nickname}}', { ...serif, fontSize: 150 }, { animation: slow('blur-in', 700) }),
      orn('cover-rule', 'sketsa-pembatas-daun', { x: cx(360), y: 1120, w: 360 }, { opacity: 0.85, animation: slow('fade', 800) }),
      text('cover-date', { x: cx(900), y: 1220, w: 900 }, '{{events.akad.date}}', { ...caps, fontSize: 28, letterSpacing: 6, color: '$text' }, { animation: slow('fade', 900) }),
      text('cover-guest', { x: cx(860), y: 1440, w: 860 }, 'Kepada\n{{guest.name}}', { ...body, fontSize: 32 }, { animation: slow('fade', 1100) }),
      vline('cover-line-bottom', 1640, 200, -0.2),
    ]),
    section('opening', 'opening', 1300, [
      orn('opening-lengkung', 'sketsa-lengkung', { x: cx(300), y: 50, w: 300 }, { opacity: 0.85, animation: slow('fade') }),
      text('opening-quote', { x: cx(820), y: 260, w: 820 }, '“Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan untukmu pasangan hidup dari jenismu sendiri, supaya kamu merasa tenteram kepadanya.”', { ...serif, fontSize: 52, fontStyle: 'italic', lineHeight: 1.35, color: '$text' }, { animation: slow('blur-in') }),
      text('opening-source', { x: cx(800), y: 860, w: 800 }, 'QS. Ar-Rum: 21', caps, { animation: slow('fade', 400) }),
    ], '$surface'),
    section('couple', 'couple', 1700, [
      text('couple-label', { x: cx(800), y: 140, w: 800 }, 'Mempelai', caps, { animation: slow('fade') }),
      ...person('groom', 'groom', 300),
      orn('couple-line', 'sketsa-pembatas-hati', { x: cx(420), y: 815, w: 420 }, { opacity: 0.85, animation: slow('fade'), parallax: 0.1 }),
      ...person('bride', 'bride', 1020),
    ]),
    section('event', 'event', 1700, [
      text('event-label', { x: cx(800), y: 140, w: 800 }, 'Waktu & Tempat', caps, { animation: slow('fade') }),
      ...eventBlock('akad', 'akad', 'Akad', 320),
      orn('event-rule', 'sketsa-pembatas-bunga', { x: cx(380), y: 790, w: 380 }, { opacity: 0.85, animation: slow('fade') }),
      ...eventBlock('resepsi', 'resepsi', 'Resepsi', 960),
    ]),
    section('closing', 'closing', 1200, [
      text('closing-thanks', { x: cx(900), y: 300, w: 900 }, 'Terima kasih', { ...serif, fontSize: 110, fontStyle: 'italic' }, { animation: slow('blur-in') }),
      text('closing-text', { x: cx(780), y: 500, w: 780 }, 'Atas doa dan kehadiran Bapak/Ibu/Saudara/i di hari bahagia kami.', { ...body, fontSize: 30, color: '$muted' }, { animation: slow('fade', 300) }),
      orn('closing-mawar', 'sketsa-pembatas-mawar', { x: cx(360), y: 620, w: 360 }, { opacity: 0.85, animation: slow('fade', 450) }),
      text('closing-names', { x: cx(900), y: 760, w: 900 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...caps, fontSize: 28, letterSpacing: 8, color: '$text' }, { animation: slow('fade', 600) }),
      vline('closing-line', 900, 200, -0.15),
    ], '$background'),
  ],
};
