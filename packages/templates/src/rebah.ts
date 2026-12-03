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
import { anim, type Extra, photo, rect, section, text } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Rebah: type laid on its side. The cover and closing are composed like a landscape poster turned
 * a quarter clockwise (read with the phone on its side): a sweeping script and a heavy lowercase
 * sans locked together, tiny labels running along both edges, small arrows. Inside, pages stay
 * upright, with the big words of each page standing on the left edge.
 */

const FONTS = { heading: 'Inter Tight', body: 'Inter Tight', script: 'Great Vibes' };

const heavy = { fontFamily: '$heading', fontWeight: 700, color: '$primary', lineHeight: 0.9, letterSpacing: -10, textTransform: 'lowercase', textAlign: 'center' } as const;
const script = { fontFamily: '$script', color: '$primary', lineHeight: 1, textAlign: 'center' } as const;
const thin = { fontFamily: 'Instrument Serif', fontStyle: 'italic', color: '$primary', lineHeight: 1, textAlign: 'left' } as const;
const tiny = { fontFamily: '$body', fontWeight: 400, color: '$primary', fontSize: 22, lineHeight: 1, letterSpacing: 1 } as const;
const body = { fontFamily: '$body', fontWeight: 300, color: '$text', lineHeight: 1.45, textAlign: 'left' } as const;

const fade = (delay = 0) => anim('fade', 1500, delay);
const blur = (delay = 0) => anim('blur-in', 1700, delay);
const rise = (delay = 0) => anim('slide-up', 1200, delay);

/** Page height of the sideways compositions. */
const PAGE = 1920;

/**
 * A text placed on a landscape page (1920 wide, 1080 tall; `u` across, `v` down) that is turned a
 * quarter clockwise onto the portrait page: the landscape's top edge becomes the right edge.
 */
function onSide(id: string, box: { u: number; v: number; w: number; h: number }, content: string, style: Parameters<typeof text>[3], extra: Extra = {}): DesignElementInput {
  const centreX = 1080 - (box.v + box.h / 2);
  const centreY = box.u + box.w / 2;
  return text(id, { x: Math.round(centreX - box.w / 2), y: Math.round(centreY - box.h / 2), w: box.w, h: box.h }, content, style, { ...extra, rotation: 90 });
}

/** A full-page photo under a veil of the background colour. */
function backdrop(id: string, height: number, veil = 0.5): DesignElementInput[] {
  return [
    photo(`${id}-foto`, { x: 0, y: 0, w: 1080, h: height }, 0, { animation: anim('zoom-out', 2600), name: 'Foto latar (ganti dari tab Media)' }),
    rect(`${id}-veil`, { x: 0, y: 0, w: 1080, h: height }, { fill: '$background', opacity: veil }),
  ];
}

/** Tiny words spaced along both long edges of a sideways page, and two small arrows. */
function edges(id: string, top: [string, string, string], bottom: [string, string, string]): DesignElementInput[] {
  const at = [100, 860, 1560];
  return [
    ...top.map((word, i) => onSide(`${id}-et${i}`, { u: at[i]!, v: 50, w: 300, h: 30 }, word, { ...tiny, textAlign: i === 2 ? 'right' : 'left' }, { animation: fade(600 + i * 100) })),
    ...bottom.map((word, i) => onSide(`${id}-eb${i}`, { u: at[i]!, v: 1000, w: 300, h: 30 }, word, { ...tiny, textAlign: i === 2 ? 'right' : 'left' }, { animation: fade(700 + i * 100) })),
    onSide(`${id}-arrow-a`, { u: 60, v: 380, w: 80, h: 50 }, '←', { ...tiny, fontSize: 40, textAlign: 'center' }, { animation: fade(900) }),
    onSide(`${id}-arrow-b`, { u: 1780, v: 380, w: 80, h: 50 }, '→', { ...tiny, fontSize: 40, textAlign: 'center' }, { animation: fade(900) }),
  ];
}

/** Tiny upright pages: a label standing on each side edge. */
function rails(id: string, height: number): DesignElementInput[] {
  const mid = Math.round(height / 2);
  return [
    text(`${id}-rail-l`, { x: 40 - 300, y: mid - 15, w: 600, h: 30 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...tiny, color: '$muted', textAlign: 'center' }, { rotation: -90 }),
    text(`${id}-rail-r`, { x: 1040 - 300, y: mid - 15, w: 600, h: 30 }, 'undangan pernikahan', { ...tiny, color: '$muted', textAlign: 'center' }, { rotation: 90 }),
  ];
}

/** A big lowercase word standing on the left edge (read top to bottom), `length` long from `top`. */
function standing(id: string, word: string, top: number, length: number, size: number, delay = 0): DesignElementInput {
  const h = Math.round(size * 1.05);
  const centreX = 80 + h / 2;
  const centreY = top + length / 2;
  return text(id, { x: Math.round(centreX - length / 2), y: Math.round(centreY - h / 2), w: length, h }, word, { ...heavy, fontSize: size, textAlign: 'left' }, { rotation: 90, animation: blur(delay) });
}

function heading(id: string, labelText: string, title: string, top: number) {
  return {
    elements: [
      text(`${id}-word`, { x: 60, y: top, w: 960 }, labelText, { ...heavy, fontSize: 112, letterSpacing: -5 }, { animation: blur(0) }),
      text(`${id}-title`, { x: 60, y: top + 92, w: 960, h: 120 }, title, { ...script, fontSize: 84, color: '$accent' }, { rotation: -3, animation: blur(300) }),
    ] as DesignElementInput[],
    bottom: top + 240,
  };
}

function person(id: string, role: 'groom' | 'bride', labelText: string): DesignElementInput[] {
  return [
    ...rails(id, 1920),
    standing(`${id}-nick`, `{{couple.${role}.nickname}}`, 160, 1600, 210, 200),
    photo(`${id}-foto`, { x: 360, y: 160, w: 660, h: 960 }, 0, { animation: anim('zoom-out', 2000) }),
    text(`${id}-label`, { x: 360, y: 1160, w: 660 }, labelText, { ...tiny, color: '$muted', letterSpacing: 4, textTransform: 'uppercase' }, { animation: fade(400) }),
    text(`${id}-name`, { x: 340, y: 1210, w: 700, h: 150 }, `{{couple.${role}.name}}`, { ...script, fontSize: 96, textAlign: 'left' }, { rotation: -3, animation: blur(500) }),
    text(`${id}-parents`, { x: 360, y: 1400, w: 660, h: 140 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...body, fontSize: 30 }, { animation: rise(600) }),
    text(`${id}-ig`, { x: 360, y: 1600, w: 660 }, `{{couple.${role}.instagram}}`, { ...thin, fontSize: 40 }, { animation: fade(700) }),
  ];
}

function eventBlock(id: string, kind: 'akad' | 'resepsi', word: string, top: number): DesignElementInput[] {
  return [
    standing(`${id}-word`, word, top, 760, 200),
    text(`${id}-date`, { x: 380, y: top + 40, w: 640, h: 120 }, `{{events.${kind}.date}}`, { ...thin, fontSize: 64 }, { animation: rise(150) }),
    text(`${id}-time`, { x: 380, y: top + 190, w: 640 }, `{{events.${kind}.time}}`, { ...body, fontSize: 32 }, { animation: rise(250) }),
    text(`${id}-venue`, { x: 380, y: top + 270, w: 640, h: 120 }, `{{events.${kind}.venue}}`, { ...heavy, fontSize: 52, letterSpacing: -2, lineHeight: 1.05, textTransform: 'none', textAlign: 'left' }, { animation: rise(300) }),
    text(`${id}-address`, { x: 380, y: top + 410, w: 640, h: 160 }, `{{events.${kind}.address}}`, { ...body, fontSize: 28, color: '$muted' }, { animation: rise(400) }),
  ];
}

const look: BlockLook = {
  prefix: 'rb',
  heading,
  muted: { fontFamily: '$body', color: '$muted', lineHeight: 1.45, fontSize: 30, fontWeight: 300 },
  backgrounds: ['$background', '$surface'],
  surfaces: ['$surface', '$background'],
  decorate: (id, height) => rails(id, height),
};

export const rebah: TemplateDefinition = {
  id: 'rebah',
  name: 'Rebah',
  category: 'editorial',
  description: 'Tipografi yang direbahkan: sampul seperti poster mendatar yang diputar, script mengalir berpadu sans tebal huruf kecil, dan label kecil di sepanjang tepi.',
  tags: ['editorial', 'tipografi', 'script', 'modern', 'minimalis', 'diputar', 'geser', 'foto', 'senja'],
  presentation: { mode: 'horizontal', desktop: 'center' },
  variants: [
    {
      id: 'senja',
      name: 'Senja Kabur',
      theme: {
        colors: { primary: '#F3DE8C', secondary: '#5D6F66', accent: '#F0B77A', background: '#7D949C', surface: '#8BA1A8', text: '#FBF4DA', muted: '#E6E0C6' },
        fonts: FONTS,
      },
    },
    {
      id: 'malam',
      name: 'Malam',
      theme: {
        colors: { primary: '#F0D58A', secondary: '#2C3442', accent: '#E7A977', background: '#1E2430', surface: '#283040', text: '#F2EEE2', muted: '#B9B6AA' },
        fonts: FONTS,
      },
    },
    {
      id: 'ladang',
      name: 'Ladang',
      theme: {
        colors: { primary: '#F1E3B5', secondary: '#45503A', accent: '#E3B074', background: '#5E6B4F', surface: '#69775A', text: '#F6EFD9', muted: '#D9D3B9' },
        fonts: FONTS,
      },
    },
    {
      id: 'pagi',
      name: 'Pagi',
      theme: {
        colors: { primary: '#B4532F', secondary: '#D8CDB8', accent: '#3F5A6B', background: '#EFE8DA', surface: '#F7F2E8', text: '#3A342C', muted: '#6E665A' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', PAGE, [
      ...backdrop('rb-cover', PAGE, 0.35),
      ...edges('rb-cover', ['Undangan', 'pernikahan', '{{events.akad.date}}'], ['Kepada', '{{guest.name}}', 'dengan hormat']),
      onSide('rb-cover-lead', { u: 700, v: 210, w: 900, h: 90 }, 'dan pada akhirnya —', { ...thin, fontSize: 76 }, { animation: fade(300) }),
      onSide('rb-cover-names', { u: 60, v: 290, w: 1800, h: 290 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...script, fontSize: 230 }, { animation: blur(500) }),
      onSide('rb-cover-kami', { u: 150, v: 610, w: 300, h: 140 }, 'kami', { ...script, fontSize: 120, textAlign: 'right' }, { animation: blur(900) }),
      onSide('rb-cover-word', { u: 430, v: 560, w: 1250, h: 320 }, 'menikah', { ...heavy, fontSize: 320, textAlign: 'left' }, { animation: blur(700) }),
      widget({ id: 'rb-music', type: 'widget', x: 160, y: 1770, width: 100, height: 100, widget: { kind: 'music', autoplay: true, loop: true } }),
    ]),
    section('opening', 'opening', 1920, [
      ...rails('rb-opening', 1920),
      text('rb-opening-script', { x: 60, y: 360, w: 960, h: 200 }, 'untuk', { ...script, fontSize: 170, color: '$accent' }, { rotation: -6, animation: blur(400) }),
      text('rb-opening-word', { x: 40, y: 470, w: 1000 }, 'selamanya', { ...heavy, fontSize: 200 }, { animation: blur(100) }),
      text('rb-opening-verse', { x: 160, y: 820, w: 760, h: 520 }, '“Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.”', { ...thin, fontSize: 48, lineHeight: 1.25, textAlign: 'center', color: '$text' }, { animation: rise(500) }),
      text('rb-opening-source', { x: 160, y: 1420, w: 760 }, 'QS. Ar-Rum: 21', { ...tiny, letterSpacing: 4, textTransform: 'uppercase', textAlign: 'center' }, { animation: fade(800) }),
    ]),
    section('couple', 'couple', 1920, person('rb-groom', 'groom', 'Mempelai pria')),
    section('couple-bride', 'custom', 1920, person('rb-bride', 'bride', 'Mempelai wanita'), '$surface'),
    countdownSection(look),
    section('event', 'event', 2620, [
      ...rails('rb-event', 2620),
      ...heading('rb-event', 'hari bahagia', 'Waktu & Tempat', 110).elements,
      ...eventBlock('rb-akad', 'akad', 'akad', 420),
      rect('rb-event-rule', { x: 380, y: 1100, w: 640, h: 2 }, { fill: '$primary', opacity: 0.6 }),
      ...eventBlock('rb-resepsi', 'resepsi', 'resepsi', 1160),
      ...mapBlock(look, 1960, { ...tiny, letterSpacing: 4, textTransform: 'uppercase', textAlign: 'center' }),
    ]),
    storySection(look),
    gallerySection(look, 0, 0, 'stack'),
    rsvpSection(look),
    wishesSection(look),
    giftSection(look),
    section('closing', 'closing', PAGE, [
      ...backdrop('rb-closing', PAGE, 0.4),
      ...edges('rb-closing', ['Sampai', 'jumpa', 'di hari bahagia'], ['Dengan', 'cinta', '{{couple.groom.nickname}} & {{couple.bride.nickname}}']),
      onSide('rb-closing-lead', { u: 700, v: 220, w: 900, h: 90 }, 'atas doa dan restu —', { ...thin, fontSize: 76 }, { animation: fade(300) }),
      onSide('rb-closing-word', { u: 200, v: 300, w: 1500, h: 320 }, 'terima kasih', { ...heavy, fontSize: 250 }, { animation: blur(500) }),
      onSide('rb-closing-names', { u: 160, v: 600, w: 1600, h: 260 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...script, fontSize: 200 }, { animation: blur(800) }),
    ]),
  ],
};
