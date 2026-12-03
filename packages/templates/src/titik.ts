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
import { anim, ellipse, line, orn, photo, rect, section, text } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Titik: one heavy, rounded lowercase word per page, ending in a full stop ("nikah.", "akad.",
 * "doa."). Hairline frame lines run down both sides (so in sideways mode they continue from page
 * to page), a three-column header in small type, a thin ring behind the word, a sparkle and the
 * theme's colours as swatches at the foot.
 */

const FONTS = { heading: 'Outfit', body: 'Inter Tight', script: 'Instrument Serif' };

const word = { fontFamily: '$heading', fontWeight: 800, color: '$primary', lineHeight: 0.9, letterSpacing: -12, textTransform: 'lowercase', textAlign: 'center' } as const;
const small = { fontFamily: '$body', fontWeight: 400, color: '$text', lineHeight: 1.08, textAlign: 'left' } as const;
const serif = { fontFamily: '$script', fontStyle: 'italic', color: '$text', lineHeight: 1.1, textAlign: 'center' } as const;

const fade = (delay = 0) => anim('fade', 1300, delay);
const rise = (delay = 0) => anim('slide-up', 1000, delay);

/** Hairlines down both sides, the full height of the page. */
function rails(id: string, height: number): DesignElementInput[] {
  return [
    rect(`${id}-rail-l`, { x: 52, y: 0, w: 2, h: height }, { fill: '$primary', opacity: 0.55 }),
    rect(`${id}-rail-r`, { x: 1026, y: 0, w: 2, h: height }, { fill: '$primary', opacity: 0.55 }),
  ];
}

/** Three columns of small type at the top: groom, a middle note, bride. */
function header(id: string, middle: string, top = 90): DesignElementInput[] {
  return [
    line(`${id}-top`, { x: 0, y: top - 34, w: 1080 }, '$primary', 2, { opacity: 0.55 }),
    text(`${id}-h-l`, { x: 90, y: top, w: 300, h: 70 }, '{{couple.groom.nickname}}\nsang pria', { ...small, fontSize: 26 }, { animation: fade(0) }),
    text(`${id}-h-c`, { x: 390, y: top, w: 300, h: 70 }, middle, { ...small, fontSize: 26, textAlign: 'center' }, { animation: fade(100) }),
    text(`${id}-h-r`, { x: 690, y: top, w: 300, h: 70 }, '{{couple.bride.nickname}}\nsang wanita', { ...small, fontSize: 26, textAlign: 'right' }, { animation: fade(200) }),
  ];
}

/** The theme's colours as four small squares (bottom right). */
function swatches(id: string, y: number): DesignElementInput[] {
  return (['$secondary', '$accent', '$surface', '$primary'] as const).map((fill, i) =>
    rect(`${id}-sw${i}`, { x: 780 + i * 58, y, w: 50, h: 50 }, { fill, stroke: { color: '$primary', width: 2 }, animation: fade(300 + i * 100) }),
  );
}

/** The big word of a block page, by section key. */
const WORDS: Record<string, string> = {
  countdown: 'segera.',
  story: 'kisah.',
  gallery: 'potret.',
  rsvp: 'hadir?',
  wishes: 'doa.',
  gift: 'kasih.',
  event: 'hari h.',
};

function heading(id: string, labelText: string, title: string, top: number) {
  const key = id.slice(id.indexOf('-') + 1);
  return {
    elements: [
      text(`${id}-label`, { x: 90, y: top, w: 900 }, `${labelText} — ${title}`, { ...small, fontSize: 26, textAlign: 'center' }, { animation: fade(0) }),
      text(`${id}-word`, { x: 60, y: top + 60, w: 960 }, WORDS[key] ?? `${title.toLowerCase()}.`, { ...word, fontSize: 190, letterSpacing: -9 }, { animation: anim('letters', 1000, 150) }),
    ] as DesignElementInput[],
    bottom: top + 300,
  };
}

function person(id: string, role: 'groom' | 'bride', no: string): DesignElementInput[] {
  return [
    ...rails(id, 1920),
    ...header(id, `mempelai\n${no}`),
    ellipse(`${id}-ring`, { x: 300, y: 300, w: 640, h: 640 }, { stroke: { color: '$primary', width: 2 }, opacity: 0.7, animation: fade(300) }),
    photo(`${id}-foto`, { x: 220, y: 380, w: 640, h: 760 }, 320, { animation: anim('zoom-out', 1800, 200) }),
    text(`${id}-nick`, { x: 30, y: 1050, w: 1020 }, `{{couple.${role}.nickname}}.`, { ...word, fontSize: 190 }, { animation: anim('letters', 1100, 300) }),
    text(`${id}-name`, { x: 90, y: 1340, w: 900 }, `{{couple.${role}.name}}`, { ...serif, fontSize: 58 }, { animation: rise(500) }),
    text(`${id}-parents`, { x: 90, y: 1450, w: 900, h: 110 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...small, fontSize: 30, textAlign: 'center', lineHeight: 1.3 }, { animation: rise(600) }),
    orn(`${id}-spark`, 'kilau', { x: 90, y: 1700, w: 60 }, { animation: fade(700) }),
    text(`${id}-ig`, { x: 170, y: 1712, w: 560 }, `{{couple.${role}.instagram}}`, { ...small, fontSize: 28 }, { animation: fade(800) }),
    ...swatches(id, 1705),
  ];
}

function eventBlock(id: string, kind: 'akad' | 'resepsi', title: string, top: number): DesignElementInput[] {
  return [
    text(`${id}-title`, { x: 60, y: top, w: 960 }, title, { ...word, fontSize: 200, textAlign: 'left' }, { animation: anim('letters', 1000) }),
    line(`${id}-rule`, { x: 90, y: top + 220, w: 900 }, '$primary', 2, { opacity: 0.55 }),
    text(`${id}-date`, { x: 90, y: top + 250, w: 440, h: 80 }, `{{events.${kind}.date}}`, { ...small, fontSize: 32, fontWeight: 500 }, { animation: rise(150) }),
    text(`${id}-time`, { x: 90, y: top + 300, w: 440 }, `{{events.${kind}.time}}`, { ...small, fontSize: 28 }, { animation: rise(250) }),
    text(`${id}-venue`, { x: 550, y: top + 250, w: 440, h: 80 }, `{{events.${kind}.venue}}`, { ...serif, fontSize: 40, textAlign: 'right' }, { animation: rise(300) }),
    text(`${id}-address`, { x: 550, y: top + 320, w: 440, h: 130 }, `{{events.${kind}.address}}`, { ...small, fontSize: 25, textAlign: 'right', lineHeight: 1.3 }, { animation: rise(400) }),
  ];
}

const look: BlockLook = {
  prefix: 'tt',
  heading,
  muted: { fontFamily: '$body', color: '$text', lineHeight: 1.4, fontSize: 30 },
  backgrounds: ['$background', '$background'],
  surfaces: ['$surface', '$surface'],
  decorate: (id, height) => rails(id, height),
};

export const titik: TemplateDefinition = {
  id: 'titik',
  name: 'Titik',
  category: 'editorial',
  description: 'Satu kata tebal huruf kecil yang diakhiri titik di setiap halaman, garis tipis yang menyambung antarhalaman, dan kotak warna tema.',
  tags: ['editorial', 'tipografi', 'minimalis', 'modern', 'sans', 'tebal', 'geser', 'swiss'],
  presentation: { mode: 'horizontal', desktop: 'center' },
  variants: [
    {
      id: 'bukit',
      name: 'Bukit',
      theme: {
        colors: { primary: '#FFFFFF', secondary: '#4E6446', accent: '#3E6F8E', background: '#7F9A86', surface: '#8DA693', text: '#FFFFFF', muted: '#E3ECE5' },
        fonts: FONTS,
      },
    },
    {
      id: 'langit',
      name: 'Langit',
      theme: {
        colors: { primary: '#FFFFFF', secondary: '#2F4A60', accent: '#E8C88E', background: '#5F84A1', surface: '#6E90AB', text: '#FFFFFF', muted: '#DCE6EE' },
        fonts: FONTS,
      },
    },
    {
      id: 'pasir',
      name: 'Pasir',
      theme: {
        colors: { primary: '#2B2620', secondary: '#B9A587', accent: '#C0643F', background: '#E4D8C4', surface: '#EDE3D3', text: '#2B2620', muted: '#5E5447' },
        fonts: FONTS,
      },
    },
    {
      id: 'arang',
      name: 'Arang',
      theme: {
        colors: { primary: '#F2F0EA', secondary: '#4A4B46', accent: '#C9D86B', background: '#1E1F1D', surface: '#2A2B28', text: '#F2F0EA', muted: '#B5B3AB' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      photo('tt-cover-foto', { x: 0, y: 1000, w: 1080, h: 920 }, 0, { animation: anim('zoom-out', 2200, 200), name: 'Foto bawah (ganti dari tab Media)' }),
      rect('tt-cover-veil', { x: 0, y: 1000, w: 1080, h: 920 }, { fill: '$background', opacity: 0.45 }),
      ...rails('tt-cover', 1920),
      ...header('tt-cover', 'undangan\npernikahan', 110),
      ellipse('tt-cover-ring', { x: 470, y: 330, w: 700, h: 700 }, { stroke: { color: '$primary', width: 2 }, opacity: 0.8, animation: fade(500) }),
      text('tt-cover-date', { x: 90, y: 640, w: 520 }, '{{events.akad.date}}', { ...small, fontSize: 34, fontWeight: 500 }, { animation: rise(400) }),
      text('tt-cover-word', { x: 20, y: 790, w: 1040 }, 'nikah.', { ...word, fontSize: 300 }, { animation: anim('letters', 1200, 300) }),
      orn('tt-cover-spark', 'kilau', { x: 80, y: 1676, w: 64 }, { animation: fade(900) }),
      text('tt-cover-lines', { x: 164, y: 1650, w: 600, h: 150 }, 'Dengan penuh syukur kami mengundang\nBapak/Ibu/Saudara/i untuk hadir\ndi hari bahagia kami.\nKepada: {{guest.name}}', { ...small, fontSize: 27 }, { animation: fade(1000) }),
      ...swatches('tt-cover', 1660),
      line('tt-cover-bottom', { x: 0, y: 1840, w: 1080 }, '$primary', 2, { opacity: 0.55 }),
      widget({ id: 'tt-music', type: 'widget', x: 950, y: 1745, width: 80, height: 80, widget: { kind: 'music', autoplay: true, loop: true } }),
    ]),
    section('opening', 'opening', 1920, [
      ...rails('tt-opening', 1920),
      ...header('tt-opening', 'sebuah\npembuka'),
      text('tt-opening-word', { x: 30, y: 400, w: 1020 }, 'kita.', { ...word, fontSize: 300 }, { animation: anim('letters', 1200) }),
      orn('tt-opening-line', 'kilau-garis', { x: 0, y: 820, w: 1080 }, { animation: anim('wipe-up', 1200, 400) }),
      text('tt-opening-verse', { x: 140, y: 1040, w: 800, h: 460 }, '“Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.”', { ...serif, fontSize: 42, lineHeight: 1.3 }, { animation: rise(300) }),
      text('tt-opening-source', { x: 140, y: 1560, w: 800 }, 'QS. Ar-Rum: 21', { ...small, fontSize: 26, textAlign: 'center' }, { animation: fade(600) }),
      ...swatches('tt-opening', 1760),
    ]),
    section('couple', 'couple', 1920, person('tt-groom', 'groom', '01')),
    section('couple-bride', 'custom', 1920, person('tt-bride', 'bride', '02')),
    countdownSection(look),
    section('event', 'event', 2300, [
      ...rails('tt-event', 2300),
      ...heading('tt-event', 'waktu & tempat', 'hari bahagia', 110).elements,
      ...eventBlock('tt-akad', 'akad', 'akad.', 440),
      ...eventBlock('tt-resepsi', 'resepsi', 'resepsi.', 960),
      ...mapBlock(look, 1540, { ...small, fontSize: 26, textAlign: 'center' }),
    ]),
    storySection(look),
    gallerySection(look, 0, 0, 'mosaic'),
    rsvpSection(look),
    wishesSection(look),
    giftSection(look),
    section('closing', 'closing', 1920, [
      ...rails('tt-closing', 1920),
      ...header('tt-closing', 'sampai\njumpa'),
      ellipse('tt-closing-ring', { x: -120, y: 360, w: 700, h: 700 }, { stroke: { color: '$primary', width: 2 }, opacity: 0.8, animation: fade(400) }),
      text('tt-closing-word', { x: 20, y: 640, w: 1040, h: 560 }, 'terima\nkasih.', { ...word, fontSize: 260 }, { animation: anim('letters', 1200, 200) }),
      text('tt-closing-names', { x: 90, y: 1330, w: 900 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...serif, fontSize: 72 }, { animation: rise(600) }),
      text('tt-closing-text', { x: 140, y: 1460, w: 800, h: 110 }, 'Atas doa dan kehadiran Bapak/Ibu/Saudara/i, kami ucapkan terima kasih.', { ...small, fontSize: 30, textAlign: 'center', lineHeight: 1.3 }, { animation: fade(800) }),
      orn('tt-closing-spark', 'kilau', { x: 90, y: 1720, w: 60 }, { animation: fade(900) }),
      ...swatches('tt-closing', 1725),
    ]),
  ],
};
