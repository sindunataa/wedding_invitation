import type { DesignElementInput } from '@wedding/design-schema';
import {
  type BlockLook,
  countdownSection,
  gallerySection,
  giftSection,
  mapBlock,
  rsvpSection,
  storySection,
  widget,
  wishesSection,
} from './blocks';
import { anim, cx, line, orn, photo, rect, section, text } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Kisah: quiet film photography with editorial type. A light serif with one word set in a bold
 * script in the middle of the line, staggered stacked headlines cut by a sparkle line, small caps
 * labels with hairlines, a pill tag, wide-spaced justified capitals, and film grain on every page.
 */

const FONTS = { heading: 'Instrument Serif', body: 'Inter Tight', script: 'Yellowtail' };

const serif = { fontFamily: '$heading', color: '$primary', lineHeight: 0.92, letterSpacing: -2 } as const;
const script = { fontFamily: '$script', color: '$accent', lineHeight: 1 } as const;
const caps = { fontFamily: '$body', fontWeight: 500, color: '$text', fontSize: 22, letterSpacing: 3, textTransform: 'uppercase', lineHeight: 1.2 } as const;
const body = { fontFamily: '$body', fontWeight: 300, color: '$text', lineHeight: 1.5 } as const;
/** Wide, justified capitals ("BEGINNING OF A NEW ..."). */
const spaced = { ...body, fontSize: 20, fontWeight: 400, letterSpacing: 4, textTransform: 'uppercase', textAlign: 'justify', lineHeight: 1.5 } as const;

const fade = (delay = 0) => anim('fade', 1600, delay);
const blur = (delay = 0) => anim('blur-in', 1800, delay);
const rise = (delay = 0) => anim('slide-up', 1400, delay);

/**
 * Film grain over a whole 1920-tall page (the grain drawing is 9:16, and ornaments keep their
 * proportions, so it only covers pages of that shape).
 */
function grain(id: string, height = 1920): DesignElementInput {
  return { id: `${id}-grain`, type: 'image', name: 'Grain film', x: 0, y: 0, width: 1080, height, src: 'ornament:grain', alt: '', fit: 'cover', opacity: 0.14 } as DesignElementInput;
}

/** A full-page photo under a veil of the background colour. */
function backdrop(id: string, height: number, veil = 0.45): DesignElementInput[] {
  return [
    photo(`${id}-foto`, { x: 0, y: 0, w: 1080, h: height }, 0, { animation: anim('zoom-out', 2800), name: 'Foto latar (ganti dari tab Media)' }),
    rect(`${id}-veil`, { x: 0, y: 0, w: 1080, h: height }, { fill: '$background', opacity: veil }),
  ];
}

/** Tiny corner labels at the top of a page. */
function corners(id: string, middle: string): DesignElementInput[] {
  const style = { ...caps, fontSize: 20, letterSpacing: 2 } as const;
  return [
    text(`${id}-c-l`, { x: 80, y: 80, w: 300 }, '{{couple.groom.nickname}}', { ...style, textAlign: 'left' }, { animation: fade(0) }),
    text(`${id}-c-m`, { x: 390, y: 80, w: 300 }, middle, { ...style, textAlign: 'center' }, { animation: fade(100) }),
    text(`${id}-c-r`, { x: 700, y: 80, w: 300 }, '{{couple.bride.nickname}}', { ...style, textAlign: 'right' }, { animation: fade(200) }),
  ];
}

/** Two small-caps labels with hairlines under them and a rule between ("CITIES GUIDE —— CURATED"). */
function labels(id: string, left: string, right: string, y: number): DesignElementInput[] {
  return [
    text(`${id}-lb-l`, { x: 120, y, w: 360 }, left, { ...caps, textAlign: 'right' }, { animation: fade(200) }),
    line(`${id}-lb-l-u`, { x: 220, y: y + 36, w: 260 }, '$text', 1.5, { opacity: 0.8 }),
    line(`${id}-lb-mid`, { x: 490, y: y + 36, w: 100 }, '$text', 1.5, { opacity: 0.8 }),
    text(`${id}-lb-r`, { x: 600, y, w: 360 }, right, { ...caps, textAlign: 'left' }, { animation: fade(300) }),
    line(`${id}-lb-r-u`, { x: 600, y: y + 36, w: 260 }, '$text', 1.5, { opacity: 0.8 }),
  ];
}

/** A rounded tag such as "#harikita". */
function pill(id: string, content: string, y: number, w = 300): DesignElementInput[] {
  return [
    rect(`${id}-pill`, { x: cx(w), y, w, h: 54 }, { stroke: { color: '$text', width: 1.5 }, radius: 27, animation: fade(0) }),
    text(`${id}-pill-t`, { x: cx(w), y: y + 14, w, h: 30 }, content, { ...caps, fontSize: 21, letterSpacing: 1, textTransform: 'none', textAlign: 'center' }, { animation: fade(0) }),
  ];
}

/**
 * A line of serif with one script word inside it: the serif part ends at `split`, the script word
 * starts just after it, so the pair reads as one line whatever the fonts measure.
 */
function mixedLine(id: string, before: string, scriptWord: string, y: number, size: number, split = 600): DesignElementInput[] {
  return [
    text(`${id}-a`, { x: 40, y, w: split - 50 }, before, { ...serif, fontSize: size, textAlign: 'right' }, { animation: blur(200) }),
    text(`${id}-b`, { x: split - 4, y: y - Math.round(size * 0.12), w: 1040 - split, h: Math.round(size * 1.25) }, scriptWord, { ...script, fontSize: Math.round(size * 1.05), textAlign: 'left' }, { rotation: -4, animation: blur(500) }),
  ];
}

function heading(id: string, labelText: string, title: string, top: number) {
  const lines = title.length > 18 ? 2 : 1;
  const titleH = Math.round(96 * 0.92 * 1.13 * lines) + 10;
  return {
    elements: [
      ...pill(id, `#${labelText.toLowerCase().replace(/[^a-z0-9]+/g, '')}`, top, 340),
      text(`${id}-title`, { x: 80, y: top + 90, w: 920, h: titleH }, title, { ...serif, fontSize: 96, textAlign: 'center' }, { animation: blur(200) }),
    ] as DesignElementInput[],
    bottom: top + 110 + titleH,
  };
}

function person(id: string, role: 'groom' | 'bride', no: string, title: string): DesignElementInput[] {
  return [
    ...backdrop(id, 1920, 0.5),
    grain(id, 1920),
    ...corners(id, no),
    ...pill(id, title, 820, 340),
    text(`${id}-nick`, { x: 40, y: 910, w: 1000, h: 250 }, `{{couple.${role}.nickname}}`, { ...serif, fontSize: 210, textAlign: 'center' }, { animation: blur(200) }),
    orn(`${id}-line`, 'kilau-garis', { x: 90, y: 1150, w: 520 }, { animation: anim('wipe-up', 1200, 500) }),
    text(`${id}-name`, { x: 300, y: 1140, w: 700, h: 110 }, `{{couple.${role}.name}}`, { ...script, fontSize: 72, textAlign: 'right' }, { rotation: -3, animation: blur(600) }),
    text(`${id}-parents`, { x: 200, y: 1330, w: 680, h: 140 }, `{{couple.${role}.childOrder}} — {{couple.${role}.father}} & {{couple.${role}.mother}}`, spaced, { animation: fade(800) }),
    text(`${id}-ig`, { x: cx(600), y: 1760, w: 600 }, `{{couple.${role}.instagram}}`, { ...caps, textAlign: 'center' }, { animation: fade(900) }),
  ];
}

function eventBlock(id: string, kind: 'akad' | 'resepsi', before: string, scriptWord: string, top: number): DesignElementInput[] {
  return [
    ...mixedLine(`${id}-title`, before, scriptWord, top, 110, 560),
    text(`${id}-date`, { x: 120, y: top + 170, w: 840 }, `{{events.${kind}.date}}`, { ...caps, fontSize: 26, textAlign: 'center' }, { animation: rise(200) }),
    text(`${id}-time`, { x: 120, y: top + 220, w: 840 }, `{{events.${kind}.time}}`, { ...body, fontSize: 30, textAlign: 'center' }, { animation: rise(300) }),
    text(`${id}-venue`, { x: 120, y: top + 290, w: 840, h: 70 }, `{{events.${kind}.venue}}`, { ...serif, fontSize: 56, lineHeight: 1.1, textAlign: 'center' }, { animation: blur(350) }),
    text(`${id}-address`, { x: 200, y: top + 380, w: 680, h: 120 }, `{{events.${kind}.address}}`, { ...spaced, fontSize: 19, letterSpacing: 3 }, { animation: fade(450) }),
  ];
}

const look: BlockLook = {
  prefix: 'ks',
  heading,
  muted: { fontFamily: '$body', color: '$muted', lineHeight: 1.5, fontSize: 30, fontWeight: 300 },
  backgrounds: ['$background', '$secondary'],
  surfaces: ['$surface', '$surface'],
};

const VERSE =
  'Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya.';

export const kisah: TemplateDefinition = {
  id: 'kisah',
  name: 'Kisah',
  category: 'editorial',
  description: 'Foto bernuansa film dengan grain, serif tipis berpadu satu kata script tebal, judul bertumpuk, label kecil bergaris, dan tag berbentuk pil.',
  tags: ['editorial', 'film', 'serif', 'script', 'tipografi', 'minimalis', 'foto', 'geser', 'vintage'],
  presentation: { mode: 'horizontal', desktop: 'split' },
  variants: [
    {
      id: 'laut',
      name: 'Laut Film',
      theme: {
        colors: { primary: '#F3E6C4', secondary: '#24393B', accent: '#EBCB82', background: '#2F4A4D', surface: '#3A5759', text: '#F3E6C4', muted: '#CFC7AA' },
        fonts: FONTS,
      },
    },
    {
      id: 'danau',
      name: 'Danau',
      theme: {
        colors: { primary: '#F4F1EA', secondary: '#262A23', accent: '#D9CFA8', background: '#353B31', surface: '#41483C', text: '#F4F1EA', muted: '#C6C3B6' },
        fonts: FONTS,
      },
    },
    {
      id: 'senja',
      name: 'Senja',
      theme: {
        colors: { primary: '#F6E4CF', secondary: '#3A2B25', accent: '#E9A66E', background: '#4A3830', surface: '#58443A', text: '#F6E4CF', muted: '#D6C2AE' },
        fonts: FONTS,
      },
    },
    {
      id: 'kabut',
      name: 'Kabut',
      theme: {
        colors: { primary: '#2C2A26', secondary: '#D9D2C4', accent: '#8C6B45', background: '#E8E3D8', surface: '#F2EEE6', text: '#2C2A26', muted: '#6B655B' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      ...backdrop('ks-cover', 1920, 0.35),
      grain('ks-cover', 1920),
      ...corners('ks-cover', '#harikita'),
      ...labels('ks-cover', 'Undangan', 'Pernikahan', 640),
      ...mixedLine('ks-cover-l1', 'Dua hati untuk', 'cerita', 760, 118, 640),
      text('ks-cover-l2', { x: 40, y: 900, w: 1000 }, 'yang selalu milik kita.', { ...serif, fontSize: 118, textAlign: 'center' }, { animation: blur(700) }),
      text('ks-cover-names', { x: 120, y: 1100, w: 840 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...caps, fontSize: 30, letterSpacing: 6, textAlign: 'center' }, { animation: fade(1000) }),
      text('ks-cover-date', { x: 120, y: 1160, w: 840 }, '{{events.akad.date}}', { ...body, fontSize: 30, textAlign: 'center' }, { animation: fade(1100) }),
      text('ks-cover-guest', { x: 80, y: 1700, w: 420, h: 120 }, 'Kepada Yth. {{guest.name}}, dengan hormat kami mengundang Anda.', { ...caps, fontSize: 18, letterSpacing: 1, lineHeight: 1.35, textAlign: 'left' }, { animation: fade(1200) }),
      text('ks-cover-sign', { x: 540, y: 1700, w: 320, h: 110 }, 'Selamanya', { ...script, fontSize: 64, textAlign: 'center', color: '$text' }, { rotation: -8, animation: fade(1300) }),
      widget({ id: 'ks-music', type: 'widget', x: 900, y: 1710, width: 100, height: 100, widget: { kind: 'music', autoplay: true, loop: true } }),
    ]),
    section('opening', 'opening', 1920, [
      ...backdrop('ks-opening', 1920, 0.55),
      grain('ks-opening', 1920),
      ...corners('ks-opening', 'Pembuka'),
      ...pill('ks-opening', '#sebuahpembuka', 560, 340),
      text('ks-opening-1', { x: 240, y: 680, w: 800 }, 'Menikmati', { ...serif, fontSize: 150, textAlign: 'left' }, { animation: blur(200) }),
      orn('ks-opening-spark', 'kilau-garis', { x: 0, y: 855, w: 300 }, { animation: anim('wipe-up', 1200, 400) }),
      text('ks-opening-2', { x: 300, y: 810, w: 760 }, 'hal kecil', { ...serif, fontSize: 150, textAlign: 'left' }, { animation: blur(400) }),
      text('ks-opening-3', { x: 140, y: 940, w: 900 }, 'bersama.', { ...serif, fontSize: 150, textAlign: 'left' }, { animation: blur(600) }),
      text('ks-opening-verse', { x: 150, y: 1210, w: 780, h: 230 }, VERSE, spaced, { animation: fade(800) }),
      text('ks-opening-source', { x: 150, y: 1480, w: 780 }, 'QS. Ar-Rum: 21', { ...caps, textAlign: 'center' }, { animation: fade(900) }),
    ]),
    section('couple', 'couple', 1920, person('ks-groom', 'groom', '01', 'mempelai pria')),
    section('couple-bride', 'custom', 1920, person('ks-bride', 'bride', '02', 'mempelai wanita')),
    countdownSection(look),
    section('event', 'event', 2260, [
      ...heading('ks-event', 'Waktu dan tempat', 'Hari yang kami nantikan', 110).elements,
      ...eventBlock('ks-akad', 'akad', 'Akad', 'nikah', 470),
      line('ks-event-rule', { x: cx(120), y: 1000, w: 120 }, '$text', 1.5),
      ...eventBlock('ks-resepsi', 'resepsi', 'Pesta', 'resepsi', 1060),
      ...mapBlock(look, 1640, { ...caps, textAlign: 'center' }),
    ], '$secondary'),
    storySection(look, 0),
    gallerySection(look, 1, 0, 'stagger'),
    rsvpSection(look, 0),
    wishesSection(look, 1),
    giftSection(look, 0),
    section('closing', 'closing', 1920, [
      ...backdrop('ks-closing', 1920, 0.45),
      grain('ks-closing', 1920),
      ...corners('ks-closing', 'Sampai jumpa'),
      ...labels('ks-closing', 'Terima', 'Kasih', 700),
      ...mixedLine('ks-closing-l1', 'Untuk setiap', 'doa', 830, 118, 640),
      text('ks-closing-l2', { x: 40, y: 970, w: 1000 }, 'yang menyertai kami.', { ...serif, fontSize: 118, textAlign: 'center' }, { animation: blur(700) }),
      text('ks-closing-names', { x: 120, y: 1200, w: 840 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...caps, fontSize: 30, letterSpacing: 6, textAlign: 'center' }, { animation: fade(1000) }),
    ]),
  ],
};
