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
import { anim, ellipse, line, photo, rect, section, text } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Tajuk: an editorial poster. One huge, tightly tracked grotesk word across the top, a rounded
 * photo panel tucked under it, a handwritten signature in the accent colour over the title, a
 * narrow left column with an italic date and a justified paragraph, and tiny print at the foot.
 */

const FONTS = { heading: 'Inter Tight', body: 'Inter Tight', script: 'Mrs Saint Delafield' };

const giant = { fontFamily: '$heading', fontWeight: 800, color: '$text', lineHeight: 0.86, letterSpacing: -10, textAlign: 'left' } as const;
const body = { fontFamily: '$body', fontWeight: 400, color: '$text', lineHeight: 1.35, textAlign: 'left' } as const;
const quote = { ...body, fontWeight: 500, lineHeight: 1.05, letterSpacing: -1 } as const;
const dateStyle = { ...body, fontWeight: 700, fontStyle: 'italic', lineHeight: 1.05, letterSpacing: -1 } as const;
const fine = { ...body, fontSize: 18, color: '$muted', lineHeight: 1.3 } as const;
const label = { ...body, fontSize: 22, fontWeight: 500, color: '$muted', letterSpacing: 1 } as const;
const sign = { fontFamily: '$script', color: '$accent', lineHeight: 1, textAlign: 'right' } as const;

const rise = (delay = 0) => anim('slide-up', 1100, delay, 'ease-out');
const fade = (delay = 0) => anim('fade', 1400, delay);

/** Tiny print at the foot of every page: credits on the left, a ring and a dot on the right. */
function foot(id: string, height: number, page: string): DesignElementInput[] {
  return [
    text(`${id}-foot`, { x: 50, y: height - 74, w: 640, h: 50 }, `Undangan pernikahan {{couple.groom.nickname}} & {{couple.bride.nickname}}\n${page}`, fine),
    ellipse(`${id}-ring`, { x: 958, y: height - 70, w: 28, h: 28 }, { stroke: { color: '$text', width: 2 } }),
    ellipse(`${id}-dot`, { x: 996, y: height - 70, w: 28, h: 28 }, { fill: '$accent' }),
  ];
}

function heading(id: string, labelText: string, title: string, top: number) {
  const lines = title.length > 16 ? 2 : 1;
  const size = 104;
  const titleH = Math.round(size * 0.92 * 1.13 * lines);
  return {
    elements: [
      text(`${id}-label`, { x: 60, y: top, w: 960 }, `( ${labelText} )`, label, { animation: fade(0) }),
      text(`${id}-title`, { x: 52, y: top + 54, w: 970, h: titleH }, title.replace(' ', lines > 1 ? '\n' : ' '), { ...giant, fontSize: size, lineHeight: 0.92, letterSpacing: -4 }, { animation: rise(120) }),
      line(`${id}-rule`, { x: 60, y: top + 84 + titleH, w: 960 }, '$text', 2),
    ] as DesignElementInput[],
    bottom: top + 110 + titleH,
  };
}

function person(id: string, role: 'groom' | 'bride', no: string, labelText: string, side: 'left' | 'right'): DesignElementInput[] {
  const left = side === 'left';
  const photoX = left ? 60 : 420;
  const colX = left ? 700 : 60;
  return [
    photo(`${id}-foto`, { x: photoX, y: 240, w: 600, h: 820 }, 36, { animation: anim('zoom-out', 1800) }),
    text(`${id}-no`, { x: colX, y: 250, w: 320 }, `(${no})`, { ...quote, fontSize: 64, fontWeight: 300, textAlign: left ? 'left' : 'right' }, { animation: fade(100) }),
    text(`${id}-label`, { x: colX, y: 350, w: 320, h: 70 }, labelText, { ...label, textAlign: left ? 'left' : 'right' }, { animation: fade(200) }),
    text(`${id}-nick`, { x: 40, y: 990, w: 1000 }, `{{couple.${role}.nickname}}`, { ...giant, fontSize: 200, textAlign: side }, { animation: rise(200) }),
    text(`${id}-sign`, { x: left ? 440 : 60, y: 1180, w: 580, h: 120 }, `{{couple.${role}.nickname}}`, { ...sign, fontSize: 110, textAlign: left ? 'right' : 'left' }, { rotation: -6, animation: fade(700) }),
    text(`${id}-name`, { x: 60, y: 1320, w: 960 }, `{{couple.${role}.name}}`, { ...dateStyle, fontSize: 48, textAlign: side }, { animation: rise(400) }),
    text(`${id}-parents`, { x: 60, y: 1410, w: 960, h: 130 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...body, fontSize: 30, color: '$muted', textAlign: side }, { animation: rise(500) }),
    text(`${id}-ig`, { x: 60, y: 1580, w: 960 }, `{{couple.${role}.instagram}}`, { ...label, textAlign: side }, { animation: fade(700) }),
  ];
}

function eventBlock(id: string, kind: 'akad' | 'resepsi', title: string, top: number): DesignElementInput[] {
  return [
    text(`${id}-title`, { x: 40, y: top, w: 1000 }, title, { ...giant, fontSize: 170 }, { animation: rise(0) }),
    text(`${id}-date`, { x: 60, y: top + 200, w: 440, h: 110 }, `{{events.${kind}.date}}`, { ...dateStyle, fontSize: 42 }, { animation: rise(150) }),
    text(`${id}-time`, { x: 60, y: top + 320, w: 440 }, `{{events.${kind}.time}}`, { ...body, fontSize: 30, color: '$muted' }, { animation: rise(250) }),
    text(`${id}-venue`, { x: 540, y: top + 200, w: 480, h: 110 }, `{{events.${kind}.venue}}`, { ...quote, fontSize: 40, fontWeight: 700 }, { animation: rise(300) }),
    text(`${id}-address`, { x: 540, y: top + 320, w: 480, h: 150 }, `{{events.${kind}.address}}`, { ...body, fontSize: 26, color: '$muted' }, { animation: rise(400) }),
  ];
}

const look: BlockLook = {
  prefix: 'tj',
  heading,
  muted: { fontFamily: '$body', color: '$muted', lineHeight: 1.45, fontSize: 30 },
  backgrounds: ['$background', '$surface'],
  surfaces: ['$surface', '$background'],
  decorate: (id, height) => foot(id, height, 'Tajuk'),
};

const INTRO =
  'Dengan memohon rahmat dan ridha Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan pernikahan kami. Merupakan kehormatan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.';

export const tajuk: TemplateDefinition = {
  id: 'tajuk',
  name: 'Tajuk',
  category: 'editorial',
  description: 'Poster editorial: satu kata raksasa yang rapat, panel foto bersudut bulat, tanda tangan script, dan kolom teks kecil rata kiri-kanan.',
  tags: ['editorial', 'poster', 'tipografi', 'minimalis', 'modern', 'grotesk', 'geser', 'foto'],
  presentation: { mode: 'horizontal', desktop: 'center' },
  variants: [
    {
      id: 'toska',
      name: 'Gading Toska',
      theme: {
        colors: { primary: '#1B1B1B', secondary: '#D9D2C3', accent: '#6FAFAA', background: '#F1EDE4', surface: '#E8E2D6', text: '#1B1B1B', muted: '#5E5A53' },
        fonts: FONTS,
      },
    },
    {
      id: 'bata',
      name: 'Bata',
      theme: {
        colors: { primary: '#1F1A17', secondary: '#E3D3C3', accent: '#C9563A', background: '#F3ECE3', surface: '#EADFD2', text: '#1F1A17', muted: '#6A5C52' },
        fonts: FONTS,
      },
    },
    {
      id: 'sage',
      name: 'Sage',
      theme: {
        colors: { primary: '#1D211C', secondary: '#D3D8CA', accent: '#7E9472', background: '#EEEFE8', surface: '#E3E6DB', text: '#1D211C', muted: '#5B6157' },
        fonts: FONTS,
      },
    },
    {
      id: 'tinta',
      name: 'Tinta',
      theme: {
        colors: { primary: '#F1EDE4', secondary: '#2B2A27', accent: '#D8B66A', background: '#141414', surface: '#1E1E1D', text: '#F1EDE4', muted: '#A8A296' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      photo('tj-cover-foto', { x: 300, y: 250, w: 730, h: 1330 }, 40, { animation: anim('zoom-out', 2000, 200) }),
      text('tj-cover-title', { x: 30, y: 46, w: 1040 }, 'Menikah', { ...giant, fontSize: 262 }, { animation: rise(0) }),
      text('tj-cover-sign', { x: 470, y: 40, w: 580, h: 110 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...sign, fontSize: 76 }, { rotation: -7, animation: fade(900) }),
      text('tj-cover-quote', { x: 50, y: 560, w: 236, h: 200 }, '“Dua hati,\nsatu janji,\nselamanya.”', { ...quote, fontSize: 38 }, { animation: rise(500) }),
      text('tj-cover-date', { x: 50, y: 900, w: 236, h: 140 }, '{{events.akad.date}}', { ...dateStyle, fontSize: 38 }, { animation: rise(650) }),
      text('tj-cover-intro', { x: 50, y: 1150, w: 222, h: 420 }, INTRO, { ...body, fontSize: 19, lineHeight: 1.3 }, { animation: fade(800) }),
      text('tj-cover-guest', { x: 50, y: 1640, w: 700, h: 110 }, 'Kepada Yth.\n{{guest.name}}', { ...quote, fontSize: 34 }, { animation: rise(1000) }),
      widget({ id: 'tj-music', type: 'widget', x: 920, y: 1620, width: 100, height: 100, widget: { kind: 'music', autoplay: true, loop: true } }),
      ...foot('tj-cover', 1920, 'Edisi pertama'),
    ]),
    section('opening', 'opening', 1800, [
      text('tj-opening-label', { x: 60, y: 140, w: 960 }, '( Pembuka )', label, { animation: fade(0) }),
      text('tj-opening-title', { x: 40, y: 220, w: 1000, h: 720 }, 'Dua\ncerita,\nsatu bab.', { ...giant, fontSize: 210 }, { animation: rise(100) }),
      text('tj-opening-sign', { x: 420, y: 760, w: 620, h: 160 }, 'baru', { ...sign, fontSize: 190 }, { rotation: -8, animation: fade(800) }),
      line('tj-opening-rule', { x: 60, y: 1030, w: 960 }, '$text', 2),
      text('tj-opening-verse', { x: 60, y: 1090, w: 600, h: 420 }, '“Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.”', { ...body, fontSize: 28, textAlign: 'justify' }, { animation: rise(300) }),
      text('tj-opening-source', { x: 700, y: 1090, w: 320, h: 90 }, 'QS. Ar-Rum: 21', { ...dateStyle, fontSize: 34, textAlign: 'right' }, { animation: fade(500) }),
      ...foot('tj-opening', 1800, 'Halaman 02'),
    ], '$surface'),
    section('couple', 'couple', 1920, [...person('tj-groom', 'groom', '01', 'Mempelai pria', 'left'), ...foot('tj-groom', 1920, 'Halaman 03')]),
    section('couple-bride', 'custom', 1920, [...person('tj-bride', 'bride', '02', 'Mempelai wanita', 'right'), ...foot('tj-bride', 1920, 'Halaman 04')], '$surface'),
    countdownSection(look),
    section('event', 'event', 2300, [
      ...heading('tj-event', 'Waktu & tempat', 'Hari Bahagia', 120).elements,
      ...eventBlock('tj-akad', 'akad', 'Akad', 400),
      rect('tj-event-panel', { x: 60, y: 900, w: 960, h: 6 }, { fill: '$accent' }),
      ...eventBlock('tj-resepsi', 'resepsi', 'Resepsi', 960),
      ...mapBlock(look, 1520, label),
      ...foot('tj-event', 2300, 'Halaman 06'),
    ]),
    storySection(look),
    gallerySection(look, 0, 28, 'bento'),
    rsvpSection(look),
    wishesSection(look),
    giftSection(look),
    section('closing', 'closing', 1920, [
      text('tj-closing-title', { x: 30, y: 120, w: 1040, h: 480 }, 'Terima\nkasih.', { ...giant, fontSize: 250 }, { animation: rise(0) }),
      photo('tj-closing-foto', { x: 300, y: 700, w: 730, h: 900 }, 40, { animation: anim('zoom-out', 2000, 200) }),
      text('tj-closing-sign', { x: 60, y: 560, w: 700, h: 130 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...sign, fontSize: 96, textAlign: 'left' }, { rotation: -6, animation: fade(800) }),
      text('tj-closing-text', { x: 50, y: 760, w: 222, h: 380 }, 'Atas doa, restu, dan kehadiran Bapak/Ibu/Saudara/i, kami ucapkan terima kasih yang sebesar-besarnya. Sampai jumpa di hari bahagia kami.', { ...body, fontSize: 20 }, { animation: fade(500) }),
      text('tj-closing-date', { x: 50, y: 1200, w: 236, h: 140 }, '{{events.akad.date}}', { ...dateStyle, fontSize: 34 }, { animation: rise(700) }),
      ...foot('tj-closing', 1920, 'Halaman terakhir'),
    ]),
  ],
};
