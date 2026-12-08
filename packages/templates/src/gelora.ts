import type { DesignElementInput } from '@wedding/design-schema';
import {
  type BlockLook,
  countdownSection,
  gallerySection,
  giftSection,
  mapBlock,
  OPENING_VERSE,
  rsvpSection,
  storySection,
  widget,
  wishesSection,
} from './blocks';
import { anim, cx, ellipse, orn, photo, rect, section, text } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Gelora: retro seventies. A grainy sunburst behind the cover, groovy waves, pill-shaped labels and
 * arched cards, chunky Fraunces with a looping script. Traced sunburst and waves (Vecteezy) take the
 * theme's four colours, so every variant gets its own palette of rays.
 */

const FONTS = { heading: 'Fraunces', body: 'Josefin Sans', script: 'Dancing Script' };

const body = { fontFamily: '$body', color: '$text', lineHeight: 1.5 } as const;
const muted = { ...body, color: '$muted' } as const;
const display = { fontFamily: '$heading', color: '$text', fontWeight: 700, lineHeight: 1.05 } as const;
const script = { fontFamily: '$script', color: '$accent', lineHeight: 1, fontWeight: 600 } as const;

const pop = (delay = 0) => anim('zoom-in', 900, delay, 'ease-out');
const rise = (delay = 0) => anim('slide-up', 1000, delay);
const soft = (delay = 0) => anim('fade', 1600, delay);

/** A pill label ("SAVE THE DATE") followed by a chunky title. */
function heading(id: string, label: string, title: string, top: number, size = 84) {
  const pillW = Math.min(760, 120 + label.length * 22);
  const titleBottom = top + 110 + Math.round(size * 1.05 * 1.13 * (title.length > 18 ? 2 : 1));
  return {
    elements: [
      rect(`${id}-pill`, { x: cx(pillW), y: top, w: pillW, h: 70 }, { fill: '$primary', radius: 35, animation: pop(0) }),
      text(`${id}-label`, { x: cx(pillW), y: top + 17, w: pillW }, label, { fontFamily: '$body', fontSize: 28, fontWeight: 700, letterSpacing: 5, color: '$background', textTransform: 'uppercase' }, { animation: pop(100) }),
      text(`${id}-title`, { x: cx(940), y: top + 100, w: 940 }, title, { ...display, fontSize: size }, { animation: rise(200) }),
    ] as DesignElementInput[],
    bottom: titleBottom,
  };
}

/** Groovy waves peeking from one side. */
function wave(id: string, y: number, left: boolean, width = 560): DesignElementInput {
  return orn(`${id}-wave`, 'retro-gelombang', { x: left ? -width / 2 : 1080 - width / 2, y, w: width }, { opacity: 0.85, rotation: left ? -8 : 8, animation: anim(left ? 'slide-right' : 'slide-left', 1400, 100), parallax: 0.12 });
}

function person(prefix: string, role: 'groom' | 'bride', top: number, waveLeft: boolean): DesignElementInput[] {
  return [
    wave(prefix, top + 150, waveLeft, 520),
    rect(`${prefix}-arch`, { x: 300, y: top, w: 480, h: 640 }, { fill: '$secondary', radius: 240, animation: pop(0) }),
    photo(`${prefix}-photo`, { x: 330, y: top + 30, w: 420, h: 580 }, 210, { animation: anim('zoom-out', 1200, 150) }),
    text(`${prefix}-nick`, { x: cx(900), y: top + 690, w: 900 }, `{{couple.${role}.nickname}}`, { ...display, fontSize: 104 }, { animation: rise(100) }),
    text(`${prefix}-name`, { x: cx(940), y: top + 830, w: 940 }, `{{couple.${role}.name}}`, { ...script, fontSize: 56 }, { animation: rise(250) }),
    text(`${prefix}-parents`, { x: cx(860), y: top + 920, w: 860 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...muted, fontSize: 30 }, { animation: rise(400) }),
  ];
}

function eventCard(prefix: string, kind: 'akad' | 'resepsi', title: string, top: number): DesignElementInput[] {
  return [
    rect(`${prefix}-shadow`, { x: 126, y: top + 16, w: 860, h: 780 }, { fill: '$primary', radius: 60 }),
    rect(`${prefix}-card`, { x: 110, y: top, w: 860, h: 780 }, { fill: '$surface', stroke: { color: '$text', width: 4 }, radius: 60, animation: pop(0) }),
    text(`${prefix}-title`, { x: cx(700), y: top + 90, w: 700 }, title, { ...script, fontSize: 96 }, { animation: rise(150) }),
    text(`${prefix}-date`, { x: cx(700), y: top + 250, w: 700 }, `{{events.${kind}.date}}`, { ...display, fontSize: 52 }, { animation: rise(250) }),
    text(`${prefix}-time`, { x: cx(700), y: top + 350, w: 700 }, `{{events.${kind}.time}}`, { ...body, fontSize: 34, fontWeight: 600 }, { animation: rise(350) }),
    ellipse(`${prefix}-dot`, { x: cx(24), y: top + 440, w: 24, h: 24 }, { fill: '$accent' }),
    text(`${prefix}-venue`, { x: cx(700), y: top + 500, w: 700 }, `{{events.${kind}.venue}}`, { ...display, fontSize: 40 }, { animation: rise(450) }),
    text(`${prefix}-address`, { x: cx(660), y: top + 580, w: 660, h: 150 }, `{{events.${kind}.address}}`, { ...muted, fontSize: 30 }, { animation: rise(550) }),
  ];
}

const look: BlockLook = {
  prefix: 'gl',
  heading: (id, label, title, top) => heading(id, label, title, top),
  muted: { ...muted },
  backgrounds: ['$background', '$surface'],
  surfaces: ['$surface', '$background'],
  // Beside the content, below the heading, so the waves never cross a title. In the story section
  // the timeline runs down the left, so the wave sits beside the heading there instead.
  decorate: (id, height, kind) => [wave(id, kind === 'story' ? 0 : Math.max(0, Math.round(height * 0.55) - 156), id.length % 2 === 0, 480)],
};

export const gelora: TemplateDefinition = {
  id: 'gelora',
  name: 'Gelora',
  category: 'retro',
  description: 'Retro 70-an: sinar matahari bertekstur di sampul, gelombang groovy, label kapsul, huruf tebal yang ceria.',
  tags: ['retro', '70an', 'groovy', 'vintage', 'ceria', 'colorful', 'funky', 'sunburst'],
  variants: [
    {
      id: 'senja',
      name: 'Senja',
      theme: {
        colors: { primary: '#E89A3C', secondary: '#3F8A82', accent: '#D9603B', background: '#F4ECD8', surface: '#FFF8E8', text: '#2B2118', muted: '#2F4B7C' },
        fonts: FONTS,
      },
    },
    {
      id: 'mint',
      name: 'Mint',
      theme: {
        colors: { primary: '#F2B544', secondary: '#4B9C8A', accent: '#E06C4C', background: '#E5F1EA', surface: '#F6FBF7', text: '#1F2A28', muted: '#35506B' },
        fonts: FONTS,
      },
    },
    {
      id: 'disko',
      name: 'Disko Malam',
      theme: {
        colors: { primary: '#FFC857', secondary: '#5CC8B6', accent: '#FF7A59', background: '#1F1B2E', surface: '#2A2540', text: '#F7EFE3', muted: '#8EA4FF' },
        fonts: FONTS,
      },
    },
    {
      id: 'kopi',
      name: 'Kopi Susu',
      theme: {
        colors: { primary: '#D99A3D', secondary: '#6C7A3E', accent: '#B5502B', background: '#EFE2CC', surface: '#FAF1E1', text: '#2E1E14', muted: '#5A3A27' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      orn('gl-cover-sinar', 'retro-sinar', { x: -180, y: 0, w: 1440, h: 1920 }, { opacity: 0.9, animation: anim('zoom-out', 2200, 0) }),
      // A taller oval with the couple's photo in a teal-ringed circle at the top.
      ellipse('gl-cover-oval', { x: 110, y: 240, w: 860, h: 1220 }, { fill: '$background', stroke: { color: '$text', width: 5 }, animation: pop(300) }),
      ellipse('gl-cover-ring', { x: 325, y: 345, w: 430, h: 430 }, { fill: '$secondary', animation: pop(400) }),
      photo('gl-cover-photo', { x: 340, y: 360, w: 400, h: 400 }, 200, { animation: anim('zoom-out', 1200, 500), name: 'Foto sampul (ganti dari tab Media)' }),
      text('gl-cover-label', { x: cx(600), y: 800, w: 600 }, 'The Wedding of', { ...script, fontSize: 56 }, { animation: rise(500) }),
      text('gl-cover-groom', { x: cx(640), y: 875, w: 640 }, '{{couple.groom.nickname}}', { ...display, fontSize: 104 }, { animation: anim('letters', 1200, 700) }),
      text('gl-cover-and', { x: cx(200), y: 990, w: 200 }, '&', { ...script, fontSize: 90 }, { animation: pop(900) }),
      text('gl-cover-bride', { x: cx(640), y: 1080, w: 640 }, '{{couple.bride.nickname}}', { ...display, fontSize: 104 }, { animation: anim('letters', 1200, 1000) }),
      rect('gl-cover-date-pill', { x: cx(520), y: 1225, w: 520, h: 72 }, { fill: '$primary', radius: 36, animation: pop(1200) }),
      text('gl-cover-date', { x: cx(520), y: 1243, w: 520 }, '{{events.akad.date}}', { fontFamily: '$body', fontSize: 28, fontWeight: 700, color: '$background' }, { animation: pop(1300) }),
      rect('gl-cover-guest-box', { x: cx(700), y: 1560, w: 700, h: 170 }, { fill: '$surface', stroke: { color: '$text', width: 4 }, radius: 40, animation: rise(1400) }),
      text('gl-cover-guest', { x: cx(640), y: 1595, w: 640 }, 'Kepada Yth.\n{{guest.name}}', { ...body, fontSize: 34, fontWeight: 600, lineHeight: 1.3 }, { animation: rise(1500) }),
      widget({ id: 'gl-music', type: 'widget', x: 930, y: 40, width: 110, height: 110, widget: { kind: 'music', autoplay: true, loop: true } }),
    ]),
    section('opening', 'opening', 1260, [
      wave('gl-opening', 60, true, 520),
      text('gl-opening-hi', { x: cx(800), y: 140, w: 800 }, 'Hai, kamu!', { ...script, fontSize: 90 }, { animation: pop(0) }),
      text('gl-opening-quote', { x: cx(820), y: 360, w: 820, h: 470 }, OPENING_VERSE, { ...body, fontSize: 38, lineHeight: 1.55 }, { animation: rise(200) }),
      rect('gl-opening-pill', { x: cx(380), y: 900, w: 380, h: 64 }, { fill: '$secondary', radius: 32, animation: pop(400) }),
      text('gl-opening-source', { x: cx(380), y: 915, w: 380 }, 'QS. Ar-Rum: 21', { fontFamily: '$body', fontSize: 26, fontWeight: 700, letterSpacing: 3, color: '$background' }, { animation: pop(500) }),
      wave('gl-opening-2', 960, false, 440),
    ], '$surface'),
    section('couple', 'couple', 3020, [
      ...heading('gl-couple', 'Mempelai', 'Dua Hati, Satu Irama', 110).elements,
      text('gl-couple-intro', { x: cx(760), y: 470, w: 760, h: 150 }, 'Dengan memohon rahmat Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan pernikahan putra-putri kami:', { ...muted, fontSize: 30 }, { animation: rise(300) }),
      ...person('gl-groom', 'groom', 680, true),
      ellipse('gl-couple-and-dot', { x: cx(180), y: 1730, w: 180, h: 180 }, { fill: '$accent', animation: pop(0) }),
      text('gl-couple-and', { x: cx(180), y: 1752, w: 180 }, '&', { ...display, fontSize: 110, color: '$background' }, { animation: pop(100) }),
      ...person('gl-bride', 'bride', 1960, false),
    ]),
    countdownSection(look),
    section('event', 'event', 3060, [
      ...heading('gl-event', 'Rangkaian Acara', 'Catat Tanggalnya!', 110).elements,
      wave('gl-event', 360, false, 520),
      ...eventCard('gl-akad', 'akad', 'Akad Nikah', 500),
      ...eventCard('gl-resepsi', 'resepsi', 'Resepsi', 1440),
      ...mapBlock(look, 2400, { fontFamily: '$body', fontSize: 30, fontWeight: 700, letterSpacing: 4, color: '$muted', textTransform: 'uppercase' }),
    ]),
    storySection(look),
    gallerySection(look, 0, 32),
    rsvpSection(look),
    wishesSection(look),
    giftSection(look),
    section('closing', 'closing', 1920, [
      orn('gl-closing-sinar', 'retro-sinar', { x: -180, y: 0, w: 1440, h: 1920 }, { opacity: 0.35, animation: soft(0) }),
      ellipse('gl-closing-oval', { x: 120, y: 420, w: 840, h: 1080 }, { fill: '$background', stroke: { color: '$text', width: 5 }, animation: pop(200) }),
      // Two lines on purpose: on one line it wrapped by itself and ran into the text below.
      text('gl-closing-title', { x: cx(700), y: 560, w: 700 }, 'Terima\nKasih!', { ...display, fontSize: 110 }, { animation: rise(300) }),
      text('gl-closing-text', { x: cx(620), y: 860, w: 620, h: 200 }, 'Kehadiran dan doa restu Bapak/Ibu/Saudara/i adalah kebahagiaan terbesar bagi kami.', { ...body, fontSize: 34 }, { animation: rise(400) }),
      text('gl-closing-label', { x: cx(620), y: 1080, w: 620 }, 'Kami yang berbahagia', { ...script, fontSize: 56 }, { animation: rise(500) }),
      text('gl-closing-names', { x: cx(660), y: 1170, w: 660 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...display, fontSize: 72 }, { animation: anim('letters', 1200, 600) }),
      text('gl-closing-family', { x: cx(600), y: 1290, w: 600 }, 'Keluarga {{couple.groom.father}} & Keluarga {{couple.bride.father}}', { ...muted, fontSize: 28 }, { animation: rise(800) }),
    ], '$background'),
  ],
};

