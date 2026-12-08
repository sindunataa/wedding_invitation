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
 * Bohemia: boho mandalas. Tribal mandalas peek in from the edges and halo each photo, warm
 * earthy colours, Josefin capitals and a light script. Traced artwork (Vecteezy), recoloured by
 * the theme: terracotta mandalas take the accent, sage ones the secondary colour.
 */

const FONTS = { heading: 'Josefin Sans', body: 'Lora', script: 'Parisienne' };

const body = { fontFamily: '$body', color: '$text', lineHeight: 1.55 } as const;
const muted = { ...body, color: '$muted' } as const;
const caps = { fontFamily: '$heading', color: '$muted', letterSpacing: 9, textTransform: 'uppercase', fontWeight: 600 } as const;
const script = { fontFamily: '$script', color: '$primary', lineHeight: 1 } as const;

const rise = (delay = 0, duration = 1700) => anim('slide-up', duration, delay);
const soft = (delay = 0, duration = 2000) => anim('fade', duration, delay);

function heading(id: string, label: string, title: string, top: number, size = 96) {
  const titleBottom = top + 60 + Math.round(size * 1.25 * 1.13);
  return {
    elements: [
      text(`${id}-label`, { x: cx(860), y: top, w: 860 }, label, { ...caps, fontSize: 30 }, { animation: rise(0) }),
      text(`${id}-title`, { x: cx(960), y: top + 60, w: 960 }, title, { ...script, fontSize: size, lineHeight: 1.25 }, { animation: rise(200) }),
      orn(`${id}-mandala`, 'mandala-suku', { x: cx(110), y: titleBottom + 10, w: 110 }, { animation: anim('rotate', 1600, 400) }),
    ] as DesignElementInput[],
    bottom: titleBottom + 130,
  };
}

/** Mandalas cut by the left and right edges, at different heights. */
function edges(id: string, height: number, left = 'mandala-panah', right = 'mandala-renda', leftTop?: number): DesignElementInput[] {
  const size = 440;
  return [
    orn(`${id}-tepi-l`, left, { x: -size / 2, y: leftTop ?? Math.max(0, Math.min(300, height - size)), w: size }, { opacity: 0.55, animation: soft(0), parallax: 0.15 }),
    orn(`${id}-tepi-r`, right, { x: 1080 - size / 2, y: Math.max(0, height - size - 80), w: size }, { opacity: 0.55, animation: soft(200), parallax: -0.15 }),
  ];
}

function person(prefix: string, role: 'groom' | 'bride', top: number): DesignElementInput[] {
  return [
    orn(`${prefix}-halo`, 'mandala-cincin', { x: 190, y: top - 50, w: 700 }, { opacity: 0.45, animation: anim('rotate', 2200, 0) }),
    photo(`${prefix}-photo`, { x: 340, y: top + 20, w: 400, h: 560 }, 200, { animation: anim('zoom-out', 1800, 200) }),
    text(`${prefix}-nick`, { x: cx(900), y: top + 680, w: 900 }, `{{couple.${role}.nickname}}`, { ...script, fontSize: 112 }, { animation: rise(100) }),
    text(`${prefix}-name`, { x: cx(940), y: top + 820, w: 940 }, `{{couple.${role}.name}}`, { ...caps, fontSize: 34, letterSpacing: 3, color: '$text', lineHeight: 1.3 }, { animation: rise(250) }),
    text(`${prefix}-parents`, { x: cx(860), y: top + 890, w: 860 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...muted, fontSize: 32 }, { animation: rise(400) }),
  ];
}

function eventCard(prefix: string, kind: 'akad' | 'resepsi', title: string, top: number): DesignElementInput[] {
  return [
    rect(`${prefix}-card`, { x: 110, y: top, w: 860, h: 800 }, { fill: '$surface', stroke: { color: '$secondary', width: 2 }, radius: 48, animation: soft(0, 1600) }),
    orn(`${prefix}-mandala`, 'mandala-titik', { x: cx(170), y: top - 85, w: 170 }, { animation: anim('rotate', 1500, 200) }),
    text(`${prefix}-title`, { x: cx(640), y: top + 140, w: 640 }, title, { ...script, fontSize: 96, lineHeight: 1.25 }, { animation: rise(200) }),
    text(`${prefix}-date`, { x: cx(640), y: top + 300, w: 640 }, `{{events.${kind}.date}}`, { ...caps, fontSize: 32, letterSpacing: 3, color: '$text', lineHeight: 1.3 }, { animation: rise(350) }),
    text(`${prefix}-time`, { x: cx(640), y: top + 370, w: 640 }, `{{events.${kind}.time}}`, { ...muted, fontSize: 34, lineHeight: 1.3 }, { animation: rise(450) }),
    rect(`${prefix}-line`, { x: cx(200), y: top + 460, w: 200, h: 3 }, { fill: '$accent', radius: 2 }),
    text(`${prefix}-venue`, { x: cx(640), y: top + 510, w: 640 }, `{{events.${kind}.venue}}`, { ...caps, fontSize: 30, letterSpacing: 3, color: '$primary' }, { animation: rise(550) }),
    text(`${prefix}-address`, { x: cx(640), y: top + 580, w: 640, h: 150 }, `{{events.${kind}.address}}`, { ...muted, fontSize: 30 }, { animation: rise(650) }),
  ];
}

const look: BlockLook = {
  prefix: 'bh',
  heading: (id, label, title, top) => heading(id, label, title, top, 88),
  muted: { ...muted },
  backgrounds: ['$background', '$surface'],
  surfaces: ['$surface', '$background'],
  // The story timeline runs down the left, so there the left mandala moves up beside the heading.
  decorate: (id, height, kind) => edges(id, height, 'mandala-tombak', 'mandala-bulu', kind === 'story' ? 0 : undefined),
};

export const bohemia: TemplateDefinition = {
  id: 'bohemia',
  name: 'Bohemia',
  category: 'boho',
  description: 'Boho dengan mandala: mandala mengintip dari tepi halaman dan menjadi lingkaran di balik foto, warna tanah yang hangat.',
  tags: ['boho', 'mandala', 'bohemian', 'tribal', 'terakota', 'sage', 'hangat', 'outdoor'],
  variants: [
    {
      id: 'terakota',
      name: 'Terakota',
      theme: {
        colors: { primary: '#A4552F', secondary: '#7C9A7E', accent: '#C46A3C', background: '#F3E7DA', surface: '#FBF4EC', text: '#3F2A20', muted: '#8A6F5E' },
        fonts: FONTS,
      },
    },
    {
      id: 'sage',
      name: 'Sage',
      theme: {
        colors: { primary: '#4F6B55', secondary: '#7F9C86', accent: '#C08A4A', background: '#E9EEE6', surface: '#F6F8F3', text: '#263329', muted: '#6F7F72' },
        fonts: FONTS,
      },
    },
    {
      id: 'arang',
      name: 'Arang',
      theme: {
        colors: { primary: '#E8C9A1', secondary: '#8FA98F', accent: '#D08A4E', background: '#2A2622', surface: '#353029', text: '#F2E8DC', muted: '#BFB2A2' },
        fonts: FONTS,
      },
    },
    {
      id: 'blush',
      name: 'Blush',
      theme: {
        colors: { primary: '#9C5B5B', secondary: '#9BAF95', accent: '#D08C6C', background: '#F7E9E4', surface: '#FFF6F2', text: '#43302E', muted: '#957771' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      // The couple's photo is the sun of the big mandala; the words sit under it.
      orn('bh-cover-mandala', 'mandala-sinar', { x: 140, y: 60, w: 800 }, { opacity: 0.28, animation: anim('rotate', 2600, 0) }),
      ...edges('bh-cover', 1920),
      photo('bh-cover-photo', { x: 330, y: 250, w: 420, h: 420 }, 210, { animation: anim('zoom-out', 2000, 300), name: 'Foto sampul (ganti dari tab Media)' }),
      text('bh-cover-label', { x: cx(860), y: 740, w: 860 }, 'The Wedding of', { ...caps, fontSize: 32, letterSpacing: 10 }, { animation: rise(500) }),
      text('bh-cover-names', { x: cx(960), y: 810, w: 960 }, '{{couple.groom.nickname}}\n&\n{{couple.bride.nickname}}', { ...script, fontSize: 120 }, { animation: anim('letters', 1800, 700) }),
      text('bh-cover-date', { x: cx(860), y: 1250, w: 860 }, '{{events.akad.date}}', { ...caps, fontSize: 32, letterSpacing: 4, color: '$text', lineHeight: 1.3 }, { animation: rise(1100) }),
      text('bh-cover-guest', { x: cx(860), y: 1325, w: 860 }, 'Kepada Yth.\n{{guest.name}}', { ...body, fontSize: 36, lineHeight: 1.3 }, { animation: rise(1300) }),
      widget({ id: 'bh-music', type: 'widget', x: 930, y: 40, width: 110, height: 110, widget: { kind: 'music', autoplay: true, loop: true } }),
    ]),
    section('opening', 'opening', 1300, [
      orn('bh-opening-mandala', 'mandala-suku', { x: cx(240), y: 100, w: 240 }, { animation: anim('rotate', 1800) }),
      text('bh-opening-quote', { x: cx(820), y: 420, w: 820, h: 470 }, OPENING_VERSE, { ...body, fontSize: 40, fontStyle: 'italic', lineHeight: 1.55 }, { animation: rise(200, 2000) }),
      text('bh-opening-source', { x: cx(600), y: 930, w: 600 }, 'QS. Ar-Rum: 21', { ...caps, fontSize: 28, letterSpacing: 4, color: '$primary' }, { animation: rise(600) }),
      orn('bh-opening-titik', 'mandala-titik', { x: cx(150), y: 1040, w: 150 }, { opacity: 0.9, animation: soft(800) }),
    ], '$surface'),
    section('couple', 'couple', 3000, [
      ...edges('bh-couple', 3000, 'mandala-roda', 'mandala-daun'),
      ...heading('bh-couple', 'Mempelai', 'Dua Jiwa, Satu Langkah', 110, 90).elements,
      text('bh-couple-intro', { x: cx(760), y: 470, w: 760, h: 150 }, 'Dengan memohon rahmat Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan pernikahan putra-putri kami:', { ...muted, fontSize: 32 }, { animation: rise(300) }),
      ...person('bh-groom', 'groom', 760),
      text('bh-couple-and', { x: cx(300), y: 1730, w: 300 }, '&', { ...script, fontSize: 150, color: '$accent' }, { animation: anim('zoom-in', 1400), parallax: -0.2 }),
      ...person('bh-bride', 'bride', 1930),
    ]),
    countdownSection(look),
    section('event', 'event', 3080, [
      ...edges('bh-event', 3080, 'mandala-bulu', 'mandala-panah'),
      ...heading('bh-event', 'Rangkaian Acara', 'Dengan Penuh Sukacita', 110, 86).elements,
      ...eventCard('bh-akad', 'akad', 'Akad Nikah', 560),
      ...eventCard('bh-resepsi', 'resepsi', 'Resepsi', 1500),
      ...mapBlock(look, 2420, { ...caps, fontSize: 30 }),
    ]),
    storySection(look),
    gallerySection(look, 0, 24),
    rsvpSection(look),
    wishesSection(look),
    giftSection(look),
    section('closing', 'closing', 1920, [
      orn('bh-closing-mandala', 'mandala-renda', { x: 90, y: 420, w: 900 }, { opacity: 0.18, animation: anim('rotate', 2600, 0) }),
      ...edges('bh-closing', 1920, 'mandala-daun', 'mandala-tombak'),
      text('bh-closing-title', { x: cx(860), y: 620, w: 860 }, 'Terima Kasih', { ...script, fontSize: 120, lineHeight: 1.25 }, { animation: rise(200) }),
      text('bh-closing-text', { x: cx(800), y: 810, w: 800, h: 230 }, 'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.', { ...body, fontSize: 36 }, { animation: rise(400) }),
      text('bh-closing-label', { x: cx(860), y: 1080, w: 860 }, 'Kami yang berbahagia', { ...caps, fontSize: 28 }, { animation: rise(600) }),
      text('bh-closing-names', { x: cx(960), y: 1140, w: 960 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...script, fontSize: 104 }, { animation: anim('letters', 1600, 700) }),
      text('bh-closing-family', { x: cx(760), y: 1290, w: 760 }, 'Keluarga {{couple.groom.father}} & Keluarga {{couple.bride.father}}', { ...muted, fontSize: 30 }, { animation: rise(900) }),
    ], '$background'),
  ],
};
