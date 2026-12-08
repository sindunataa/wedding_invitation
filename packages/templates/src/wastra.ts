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
import { anim, cx, orn, photo, rect, section, text } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Wastra: batik cloth. Bands of floral batik frame the top and foot of the page and divide each
 * card, with a fine double border like the edge of a kain. Traced batik (Vecteezy) recoloured by
 * the theme: red flowers take the accent, leaves the secondary colour, the ground the light tone.
 */

const FONTS = { heading: 'Marcellus', body: 'Lora', script: 'Parisienne' };

const body = { fontFamily: '$body', color: '$text', lineHeight: 1.55 } as const;
const muted = { ...body, color: '$muted' } as const;
const caps = { fontFamily: '$heading', color: '$muted', letterSpacing: 8, textTransform: 'uppercase' } as const;
const script = { fontFamily: '$script', color: '$primary', lineHeight: 1 } as const;

const rise = (delay = 0, duration = 1700) => anim('slide-up', duration, delay);
const soft = (delay = 0, duration = 2000) => anim('fade', duration, delay);

/** Batik band: 600×148 artwork, so 1080 wide is 266 tall. */
const BAND_H = 266;
const band = (id: string, y: number, delay = 0): DesignElementInput =>
  orn(id, 'batik-kembang', { x: 0, y, w: 1080 }, { animation: anim('wipe-up', 1600, delay) });

/** The fine double border of a kain along both sides. */
function kain(id: string, top: number, bottom: number): DesignElementInput[] {
  return [
    rect(`${id}-pinggir`, { x: 36, y: top, w: 1008, h: bottom - top }, { stroke: { color: '$accent', width: 3 }, animation: soft(0) }),
    rect(`${id}-pinggir-2`, { x: 52, y: top + 16, w: 976, h: bottom - top - 32 }, { stroke: { color: '$secondary', width: 1 } }),
  ];
}

function heading(id: string, label: string, title: string, top: number, size = 92) {
  const titleBottom = top + 60 + Math.round(size * 1.25 * 1.13);
  return {
    elements: [
      text(`${id}-label`, { x: cx(860), y: top, w: 860 }, label, { ...caps, fontSize: 30 }, { animation: rise(0) }),
      text(`${id}-title`, { x: cx(960), y: top + 60, w: 960 }, title, { ...script, fontSize: size, lineHeight: 1.25 }, { animation: rise(200) }),
      orn(`${id}-band`, 'batik-kembang', { x: cx(460), y: titleBottom + 10, w: 460 }, { animation: anim('wipe-up', 1400, 300) }),
    ] as DesignElementInput[],
    bottom: titleBottom + 130,
  };
}

function person(prefix: string, role: 'groom' | 'bride', top: number): DesignElementInput[] {
  return [
    rect(`${prefix}-frame`, { x: 320, y: top, w: 440, h: 600 }, { fill: '$secondary', radius: 12, animation: soft(0) }),
    photo(`${prefix}-photo`, { x: 340, y: top + 20, w: 400, h: 560 }, 6, { animation: anim('zoom-out', 1800, 100) }),
    orn(`${prefix}-band`, 'batik-kembang', { x: 280, y: top + 560, w: 520 }, { animation: anim('wipe-up', 1400, 300) }),
    text(`${prefix}-nick`, { x: cx(900), y: top + 720, w: 900 }, `{{couple.${role}.nickname}}`, { ...script, fontSize: 110 }, { animation: rise(100) }),
    text(`${prefix}-name`, { x: cx(940), y: top + 860, w: 940 }, `{{couple.${role}.name}}`, { ...caps, fontSize: 36, letterSpacing: 3, color: '$text', lineHeight: 1.3 }, { animation: rise(250) }),
    text(`${prefix}-parents`, { x: cx(860), y: top + 930, w: 860 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...muted, fontSize: 32 }, { animation: rise(400) }),
  ];
}

function eventCard(prefix: string, kind: 'akad' | 'resepsi', title: string, top: number): DesignElementInput[] {
  return [
    rect(`${prefix}-card`, { x: 110, y: top, w: 860, h: 820 }, { fill: '$surface', stroke: { color: '$accent', width: 2 }, animation: soft(0, 1600) }),
    orn(`${prefix}-band`, 'batik-kembang', { x: 111, y: top + 1, w: 858 }, { animation: anim('wipe-up', 1400, 200) }),
    text(`${prefix}-title`, { x: cx(640), y: top + 250, w: 640 }, title, { ...script, fontSize: 92, lineHeight: 1.25 }, { animation: rise(200) }),
    text(`${prefix}-date`, { x: cx(640), y: top + 400, w: 640 }, `{{events.${kind}.date}}`, { ...caps, fontSize: 32, letterSpacing: 3, color: '$text', lineHeight: 1.3 }, { animation: rise(350) }),
    text(`${prefix}-time`, { x: cx(640), y: top + 465, w: 640 }, `{{events.${kind}.time}}`, { ...muted, fontSize: 32, lineHeight: 1.3 }, { animation: rise(450) }),
    text(`${prefix}-venue`, { x: cx(640), y: top + 560, w: 640 }, `{{events.${kind}.venue}}`, { ...caps, fontSize: 30, letterSpacing: 3, color: '$primary' }, { animation: rise(550) }),
    text(`${prefix}-address`, { x: cx(640), y: top + 630, w: 640, h: 150 }, `{{events.${kind}.address}}`, { ...muted, fontSize: 30 }, { animation: rise(650) }),
  ];
}

const look: BlockLook = {
  prefix: 'ws',
  heading: (id, label, title, top) => heading(id, label, title, top, 86),
  muted: { ...muted },
  backgrounds: ['$background', '$surface'],
  surfaces: ['$surface', '$background'],
  decorate: (id, height) => kain(id, 24, height - 24),
};

export const wastra: TemplateDefinition = {
  id: 'wastra',
  name: 'Wastra',
  category: 'etnik',
  description: 'Kain batik: pita batik bunga di kepala dan kaki halaman serta di tiap kartu, pinggiran ganda seperti tepi kain.',
  tags: ['batik', 'wastra', 'kain', 'nusantara', 'etnik', 'tradisional', 'jawa', 'floral'],
  variants: [
    {
      id: 'sogan-merah',
      name: 'Sogan Merah',
      theme: {
        colors: { primary: '#7A2E1E', secondary: '#2F6B4F', accent: '#B3261E', background: '#F6EBDD', surface: '#FFF7EC', text: '#3A2418', muted: '#7A6150' },
        fonts: FONTS,
      },
    },
    {
      id: 'nila',
      name: 'Nila',
      theme: {
        colors: { primary: '#1F2F5C', secondary: '#6B8F71', accent: '#2E4A8C', background: '#EEF0F6', surface: '#FFFFFF', text: '#1B2235', muted: '#66708A' },
        fonts: FONTS,
      },
    },
    {
      id: 'hijau-tua',
      name: 'Hijau Tua',
      theme: {
        colors: { primary: '#F2D58A', secondary: '#8DB08A', accent: '#E0B04A', background: '#1E3A2F', surface: '#264739', text: '#F5EFE0', muted: '#C9C2A6' },
        fonts: FONTS,
      },
    },
    {
      id: 'kunyit',
      name: 'Kunyit',
      theme: {
        colors: { primary: '#8A4B12', secondary: '#5B7B3A', accent: '#C8811A', background: '#FBF1DC', surface: '#FFF9EC', text: '#3B2A12', muted: '#8A7457' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      band('ws-cover-band-top', 0),
      band('ws-cover-band-bottom', 1920 - BAND_H, 200),
      ...kain('ws-cover', BAND_H + 30, 1920 - BAND_H - 30),
      photo('ws-cover-photo', { x: 390, y: 330, w: 300, h: 400 }, 150, { animation: anim('zoom-out', 2000, 300), name: 'Foto sampul (ganti dari tab Media)' }),
      text('ws-cover-label', { x: cx(860), y: 775, w: 860 }, 'Pawiwahan', { ...caps, fontSize: 34, letterSpacing: 12 }, { animation: rise(500) }),
      text('ws-cover-names', { x: cx(900), y: 845, w: 900 }, '{{couple.groom.nickname}}\n&\n{{couple.bride.nickname}}', { ...script, fontSize: 112 }, { animation: anim('letters', 1800, 700) }),
      text('ws-cover-date', { x: cx(860), y: 1250, w: 860 }, '{{events.akad.date}}', { ...caps, fontSize: 32, letterSpacing: 4, color: '$text', lineHeight: 1.3 }, { animation: rise(1100) }),
      text('ws-cover-guest', { x: cx(800), y: 1325, w: 800 }, 'Kepada Yth.\n{{guest.name}}', { ...body, fontSize: 36, lineHeight: 1.3 }, { animation: rise(1300) }),
      widget({ id: 'ws-music', type: 'widget', x: 930, y: 290, width: 110, height: 110, widget: { kind: 'music', autoplay: true, loop: true } }),
    ]),
    section('opening', 'opening', 1300, [
      ...kain('ws-opening', 24, 1276),
      orn('ws-opening-band', 'batik-kembang', { x: cx(560), y: 110, w: 560 }, { animation: anim('wipe-up', 1600) }),
      text('ws-opening-quote', { x: cx(800), y: 400, w: 800, h: 470 }, OPENING_VERSE, { ...body, fontSize: 40, fontStyle: 'italic', lineHeight: 1.55 }, { animation: rise(200, 2000) }),
      text('ws-opening-source', { x: cx(600), y: 920, w: 600 }, 'QS. Ar-Rum: 21', { ...caps, fontSize: 28, letterSpacing: 4, color: '$primary' }, { animation: rise(600) }),
      orn('ws-opening-band-2', 'batik-kembang', { x: cx(440), y: 1040, w: 440 }, { animation: anim('wipe-up', 1600, 600) }),
    ], '$surface'),
    section('couple', 'couple', 3000, [
      ...kain('ws-couple', 24, 2976),
      ...heading('ws-couple', 'Mempelai', 'Dua Hati, Satu Kain', 110, 90).elements,
      text('ws-couple-intro', { x: cx(760), y: 470, w: 760, h: 150 }, 'Dengan memohon rahmat Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan pernikahan putra-putri kami:', { ...muted, fontSize: 32 }, { animation: rise(300) }),
      ...person('ws-groom', 'groom', 680),
      text('ws-couple-and', { x: cx(300), y: 1740, w: 300 }, '&', { ...script, fontSize: 150, color: '$accent' }, { animation: anim('zoom-in', 1400), parallax: -0.2 }),
      ...person('ws-bride', 'bride', 1930),
    ]),
    countdownSection(look),
    section('event', 'event', 3120, [
      ...kain('ws-event', 24, 3096),
      ...heading('ws-event', 'Rangkaian Acara', 'Dengan Penuh Sukacita', 110, 86).elements,
      ...eventCard('ws-akad', 'akad', 'Akad Nikah', 520),
      ...eventCard('ws-resepsi', 'resepsi', 'Resepsi', 1460),
      ...mapBlock(look, 2420, { ...caps, fontSize: 30 }),
    ]),
    storySection(look),
    gallerySection(look, 0, 8),
    rsvpSection(look),
    wishesSection(look),
    giftSection(look),
    section('closing', 'closing', 1920, [
      band('ws-closing-band-top', 0),
      band('ws-closing-band-bottom', 1920 - BAND_H, 200),
      ...kain('ws-closing', BAND_H + 30, 1920 - BAND_H - 30),
      text('ws-closing-title', { x: cx(860), y: 560, w: 860 }, 'Matur Nuwun', { ...script, fontSize: 120, lineHeight: 1.25 }, { animation: rise(200) }),
      text('ws-closing-text', { x: cx(800), y: 750, w: 800, h: 230 }, 'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.', { ...body, fontSize: 36 }, { animation: rise(400) }),
      text('ws-closing-label', { x: cx(860), y: 1020, w: 860 }, 'Kami yang berbahagia', { ...caps, fontSize: 28 }, { animation: rise(600) }),
      text('ws-closing-names', { x: cx(900), y: 1080, w: 900 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...script, fontSize: 100 }, { animation: anim('letters', 1600, 700) }),
      text('ws-closing-family', { x: cx(760), y: 1230, w: 760 }, 'Keluarga {{couple.groom.father}} & Keluarga {{couple.bride.father}}', { ...muted, fontSize: 30 }, { animation: rise(900) }),
    ], '$background'),
  ],
};
