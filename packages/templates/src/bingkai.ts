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
 * Bingkai: a paper frame on a coloured mat (or a full photo on the cover). A large high-contrast
 * serif word sits on the frame with a photo window rising over the lower part of its letters, as
 * if the picture were slid in front of the title. Small geometric sans in the corners, a barcode.
 */

const FONTS = { heading: 'Bodoni Moda', body: 'Outfit', script: 'Bodoni Moda' };

const serif = { fontFamily: '$heading', fontWeight: 500, color: '$text', lineHeight: 1, letterSpacing: -4 } as const;
const italic = { fontFamily: '$script', fontStyle: 'italic', fontWeight: 400, color: '$text', lineHeight: 1.05 } as const;
const sans = { fontFamily: '$body', fontWeight: 300, color: '$text', lineHeight: 1.2, textAlign: 'left' } as const;
const tag = { ...sans, fontWeight: 500, lineHeight: 1 } as const;
const label = { ...sans, fontSize: 22, fontWeight: 400, color: '$muted', letterSpacing: 2, textTransform: 'uppercase' } as const;

const fade = (delay = 0) => anim('fade', 1400, delay);
const rise = (delay = 0) => anim('slide-up', 1200, delay);

/** The paper frame inside the mat. */
const frame = (id: string, height: number, inset = 60) =>
  rect(`${id}-frame`, { x: inset, y: inset, w: 1080 - inset * 2, h: height - inset * 2 }, { fill: '$background' });

/**
 * A big serif word with a photo window over the lower part of its letters. `top` is the word's
 * top; the window starts a little above the baseline and runs `windowH` down.
 */
function slidUnder(id: string, word: string, top: number, size: number, windowH: number, wordAnim = 0): DesignElementInput[] {
  const windowTop = top + Math.round(size * 0.78);
  return [
    text(`${id}-word`, { x: 80, y: top, w: 920, h: Math.round(size * 1.13) }, word, { ...serif, fontSize: size, textAlign: 'center' }, { animation: anim('blur-in', 1600, wordAnim) }),
    photo(`${id}-window`, { x: 120, y: windowTop, w: 840, h: windowH }, 0, { animation: anim('wipe-up', 1500, wordAnim + 400), name: 'Jendela foto (ganti dari tab Media)' }),
  ];
}

/** Small print in the frame's top corners. */
function corners(id: string, top: number, right: string): DesignElementInput[] {
  return [
    text(`${id}-mark`, { x: 120, y: top, w: 420, h: 96 }, '{{couple.groom.nickname}}\n& {{couple.bride.nickname}}', { ...tag, fontSize: 40 }, { animation: fade(100) }),
    text(`${id}-note`, { x: 540, y: top + 4, w: 420, h: 120 }, right, { ...sans, fontSize: 28, textAlign: 'right' }, { animation: fade(250) }),
  ];
}

function heading(id: string, labelText: string, title: string, top: number) {
  const lines = title.length > 15 ? 2 : 1;
  const size = 96;
  const titleH = Math.round(size * 1.05 * 1.13 * lines);
  return {
    elements: [
      text(`${id}-label`, { x: 120, y: top, w: 840 }, labelText, { ...label, textAlign: 'center' }, { animation: fade(0) }),
      text(`${id}-title`, { x: 100, y: top + 50, w: 880, h: titleH }, title, { ...italic, fontSize: size, textAlign: 'center' }, { animation: anim('blur-in', 1400, 150) }),
      line(`${id}-rule`, { x: cx(80), y: top + 80 + titleH, w: 80 }, '$text', 2),
    ] as DesignElementInput[],
    bottom: top + 100 + titleH,
  };
}

function person(id: string, role: 'groom' | 'bride', labelText: string): DesignElementInput[] {
  return [
    frame(id, 1920),
    ...corners(id, 120, labelText),
    ...slidUnder(id, `{{couple.${role}.nickname}}`, 330, 200, 820),
    text(`${id}-name`, { x: 120, y: 1340, w: 840 }, `{{couple.${role}.name}}`, { ...italic, fontSize: 56, textAlign: 'center' }, { animation: rise(500) }),
    text(`${id}-parents`, { x: 120, y: 1440, w: 840, h: 120 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...sans, fontSize: 30, color: '$muted', textAlign: 'center', lineHeight: 1.4 }, { animation: rise(600) }),
    text(`${id}-ig`, { x: 120, y: 1760, w: 840 }, `{{couple.${role}.instagram}}`, { ...sans, fontSize: 26, textAlign: 'right' }, { animation: fade(700) }),
  ];
}

function eventBlock(id: string, kind: 'akad' | 'resepsi', title: string, top: number): DesignElementInput[] {
  return [
    text(`${id}-title`, { x: 120, y: top, w: 840 }, title, { ...serif, fontSize: 150, textAlign: 'left' }, { animation: anim('blur-in', 1500) }),
    line(`${id}-rule`, { x: 120, y: top + 190, w: 840 }, '$text', 2),
    text(`${id}-date`, { x: 120, y: top + 220, w: 400 }, `{{events.${kind}.date}}`, { ...tag, fontSize: 32 }, { animation: rise(150) }),
    text(`${id}-time`, { x: 120, y: top + 280, w: 400 }, `{{events.${kind}.time}}`, { ...sans, fontSize: 28, color: '$muted' }, { animation: rise(250) }),
    text(`${id}-venue`, { x: 540, y: top + 220, w: 420, h: 100 }, `{{events.${kind}.venue}}`, { ...italic, fontSize: 40, textAlign: 'right' }, { animation: rise(300) }),
    text(`${id}-address`, { x: 540, y: top + 330, w: 420, h: 110 }, `{{events.${kind}.address}}`, { ...sans, fontSize: 25, color: '$muted', textAlign: 'right' }, { animation: rise(400) }),
  ];
}

const look: BlockLook = {
  prefix: 'bk',
  heading,
  muted: { fontFamily: '$body', color: '$muted', lineHeight: 1.45, fontSize: 30, fontWeight: 300 },
  backgrounds: ['$secondary', '$secondary'],
  surfaces: ['$surface', '$surface'],
  decorate: (id, height) => [frame(id, height, 40)],
};

export const bingkai: TemplateDefinition = {
  id: 'bingkai',
  name: 'Bingkai',
  category: 'editorial',
  description: 'Bingkai kertas di atas warna atau foto penuh, judul serif besar yang setengah tertutup jendela foto, dan teks kecil di pojok.',
  tags: ['editorial', 'bingkai', 'serif', 'tipografi', 'minimalis', 'majalah', 'geser', 'foto'],
  presentation: { mode: 'horizontal', desktop: 'split' },
  variants: [
    {
      id: 'zaitun',
      name: 'Zaitun',
      theme: {
        colors: { primary: '#23221F', secondary: '#5F654E', accent: '#9C8B74', background: '#EEEAE4', surface: '#E4DFD7', text: '#23221F', muted: '#6D6A64' },
        fonts: FONTS,
      },
    },
    {
      id: 'senja',
      name: 'Senja',
      theme: {
        colors: { primary: '#2B211C', secondary: '#9A5B3F', accent: '#C8925F', background: '#F2EBE2', surface: '#E9DED1', text: '#2B211C', muted: '#76665B' },
        fonts: FONTS,
      },
    },
    {
      id: 'kabut',
      name: 'Kabut',
      theme: {
        colors: { primary: '#1F2427', secondary: '#7D8A92', accent: '#9FB0B9', background: '#EFF0EE', surface: '#E3E6E5', text: '#1F2427', muted: '#646C70' },
        fonts: FONTS,
      },
    },
    {
      id: 'malam',
      name: 'Malam',
      theme: {
        colors: { primary: '#EDE7DC', secondary: '#0F0F0E', accent: '#B9A27E', background: '#1D1C1A', surface: '#282623', text: '#EDE7DC', muted: '#A49E92' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      photo('bk-cover-mat', { x: 0, y: 0, w: 1080, h: 1920 }, 0, { animation: anim('zoom-out', 2400), name: 'Foto latar (ganti dari tab Media)' }),
      frame('bk-cover', 1920, 80),
      ...corners('bk-cover', 150, 'Dua hati.\nSatu tujuan.\nSelamanya.'),
      orn('bk-cover-barcode', 'barcode', { x: 120, y: 270, w: 200, h: 60 }, { animation: fade(300) }),
      ...slidUnder('bk-cover', 'Menikah', 420, 210, 1030, 300),
      text('bk-cover-date', { x: 120, y: 1690, w: 380 }, '{{events.akad.date}}', { ...tag, fontSize: 26 }, { animation: fade(900) }),
      text('bk-cover-guest', { x: 500, y: 1690, w: 460, h: 80 }, 'Untuk {{guest.name}}', { ...sans, fontSize: 30, textAlign: 'right' }, { animation: fade(1000) }),
      widget({ id: 'bk-music', type: 'widget', x: 975, y: 0, width: 90, height: 90, widget: { kind: 'music', autoplay: true, loop: true } }),
    ], '$secondary'),
    section('opening', 'opening', 1920, [
      frame('bk-opening', 1920),
      ...corners('bk-opening', 120, 'Sebuah\npembuka'),
      text('bk-opening-big', { x: 100, y: 330, w: 880, h: 690 }, 'Kasih\n&\nsayang', { ...serif, fontSize: 190, lineHeight: 1.05, textAlign: 'center' }, { animation: anim('blur-in', 1600) }),
      text('bk-opening-verse', { x: 160, y: 1100, w: 760, h: 440 }, '“Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.”', { ...italic, fontSize: 38, textAlign: 'center', lineHeight: 1.35 }, { animation: rise(300) }),
      text('bk-opening-source', { x: 120, y: 1560, w: 840 }, 'QS. Ar-Rum: 21', { ...label, textAlign: 'center' }, { animation: fade(600) }),
      orn('bk-opening-barcode', 'barcode', { x: 760, y: 1740, w: 200, h: 60 }, { animation: fade(700) }),
    ], '$secondary'),
    section('couple', 'couple', 1920, person('bk-groom', 'groom', 'Mempelai\npria'), '$secondary'),
    section('couple-bride', 'custom', 1920, person('bk-bride', 'bride', 'Mempelai\nwanita'), '$secondary'),
    countdownSection(look),
    section('event', 'event', 2240, [
      frame('bk-event', 2240, 40),
      ...heading('bk-event', 'Waktu & tempat', 'Hari Bahagia', 120).elements,
      ...eventBlock('bk-akad', 'akad', 'Akad', 380),
      ...eventBlock('bk-resepsi', 'resepsi', 'Resepsi', 880),
      ...mapBlock(look, 1440, { ...label, textAlign: 'center' }),
    ], '$secondary'),
    storySection(look),
    gallerySection(look, 0, 0, 'slide'),
    rsvpSection(look),
    wishesSection(look),
    giftSection(look),
    section('closing', 'closing', 1920, [
      photo('bk-closing-mat', { x: 0, y: 0, w: 1080, h: 1920 }, 0, { animation: anim('zoom-out', 2400), name: 'Foto latar (ganti dari tab Media)' }),
      frame('bk-closing', 1920, 80),
      ...corners('bk-closing', 150, 'Sampai jumpa\ndi hari bahagia.'),
      ...slidUnder('bk-closing', 'Terima kasih', 420, 140, 900, 200),
      text('bk-closing-text', { x: 120, y: 1520, w: 840, h: 150 }, 'Atas doa, restu, dan kehadiran Bapak/Ibu/Saudara/i, kami ucapkan terima kasih.', { ...sans, fontSize: 30, textAlign: 'center', lineHeight: 1.4 }, { animation: rise(600) }),
      orn('bk-closing-barcode', 'barcode', { x: 120, y: 1700, w: 200, h: 60 }, { animation: fade(800) }),
      text('bk-closing-names', { x: 400, y: 1700, w: 560 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...italic, fontSize: 44, textAlign: 'right' }, { animation: fade(900) }),
    ], '$secondary'),
  ],
};
