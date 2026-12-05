import type { DesignElementInput } from '@wedding/design-schema';
import { type BlockLook, giftSection, rsvpSection, storySection, widget, wishesSection } from './blocks';
import { anim, cx, line, photo, rect, section, text } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Lensa: a film-photography journal. Pages of deep black and pale grey take turns; a classic serif
 * sets names and big lines, upright mixed with italic, next to a small neat sans for everything else.
 * On the opening page the names run across the photo without end. On laptops it fills the screen:
 * backdrops (photos or videos) and the running names reach the edges. Small prints are scattered around a quote, headings carry a slash ("Kisah / Perjalanan"), the
 * events read as a two-column list with long arrows, the gallery is a numbered archive of prints, and
 * the last page says thank you with a small photo set between the two words.
 *
 * Colour roles: $background is the main page tone and $text sits on it; $secondary is the contrasting
 * page tone, where text uses $background. $accent is the warm tone of the quote and the buttons.
 */

const FONTS = { heading: 'Playfair Display', body: 'Inter Tight', script: 'Playfair Display' };

const serif = { fontFamily: '$heading', color: '$primary', fontWeight: 400, lineHeight: 1.08, letterSpacing: -1 } as const;
const italic = { ...serif, fontStyle: 'italic' } as const;
const sans = { fontFamily: '$body', color: '$text', fontWeight: 400, lineHeight: 1.55 } as const;
const caps = { fontFamily: '$body', color: '$text', fontWeight: 500, fontSize: 20, letterSpacing: 4, textTransform: 'uppercase', lineHeight: 1.2 } as const;
/** On the contrasting ($secondary) pages. */
const onLight = { color: '$background' } as const;

const fade = (delay = 0) => anim('fade', 1600, delay);
const rise = (delay = 0) => anim('slide-up', 1300, delay);
const focus = (delay = 0) => anim('blur-in', 1700, delay);
const drift = (delay = 0) => anim('slide-left', 2200, delay, 'ease-in-out');

/**
 * A full-page photo under a veil of the page colour; the slot also takes a video (it then plays
 * muted and looping). On laptops both reach the screen edges.
 */
function backdrop(id: string, height: number, veil: number): DesignElementInput[] {
  return [
    photo(`${id}-foto`, { x: 0, y: 0, w: 1080, h: height }, 0, { animation: anim('zoom-out', 3000), name: 'Foto/video latar (ganti dari tab Media)', bleed: true }),
    rect(`${id}-veil`, { x: 0, y: 0, w: 1080, h: height }, { fill: '$background', opacity: veil, bleed: true }),
  ];
}

/** The running line at the top of a page: two small caps labels at the edges, below the menu button. */
function masthead(id: string, left: string, right: string, color: '$text' | '$background' = '$text'): DesignElementInput[] {
  const style = { ...caps, fontSize: 22, fontWeight: 600, letterSpacing: 0, color } as const;
  return [
    text(`${id}-mh-l`, { x: 70, y: 160, w: 470 }, left, { ...style, textAlign: 'left' }, { animation: fade(0), bleed: true }),
    text(`${id}-mh-r`, { x: 540, y: 160, w: 470 }, right, { ...style, textAlign: 'right' }, { animation: fade(100), bleed: true }),
  ];
}

/** A long arrow pointing right (a line with a two-stroke head). */
function arrow(id: string, x: number, y: number, w: number, color: '$text' | '$background'): DesignElementInput[] {
  return [
    line(`${id}-shaft`, { x, y, w }, color, 2),
    line(`${id}-head-a`, { x: x + w - 26, y: y - 9, w: 30 }, color, 2, { rotation: 35 }),
    line(`${id}-head-b`, { x: x + w - 26, y: y + 9, w: 30 }, color, 2, { rotation: -35 }),
  ];
}

/** Section heading: a small caps label, then a serif title with a slash before its second half. */
function heading(id: string, label: string, title: string, top: number) {
  const lines = title.length > 16 ? 2 : 1;
  const titleH = Math.round(92 * 1.08 * 1.13 * lines) + 10;
  return {
    elements: [
      text(`${id}-label`, { x: 90, y: top, w: 900 }, label, { ...caps, color: '$muted', textAlign: 'left' }, { animation: fade(0) }),
      text(`${id}-title`, { x: 90, y: top + 60, w: 900, h: titleH }, title, { ...serif, fontSize: 92, textAlign: 'left' }, { animation: focus(150) }),
    ] as DesignElementInput[],
    bottom: top + 60 + titleH,
  };
}

/** One of the couple: label, a tall portrait, "(Panggilan)" and the full name, parents, Instagram. */
function person(id: string, role: 'groom' | 'bride', label: string, photoX: number): DesignElementInput[] {
  return [
    text(`${id}-label`, { x: 90, y: 130, w: 900 }, label, { ...sans, fontSize: 30, color: '$muted', textAlign: 'center' }, { animation: fade(0) }),
    photo(`${id}-foto`, { x: photoX, y: 230, w: 810, h: 1080 }, 0, { animation: anim('zoom-out', 2400), name: `Foto ${label.toLowerCase()} (ganti dari tab Media)` }),
    text(`${id}-nick`, { x: 90, y: 1390, w: 900 }, `({{couple.${role}.nickname}})`, { ...serif, fontSize: 76, textAlign: 'left' }, { animation: focus(200) }),
    text(`${id}-name`, { x: 90, y: 1490, w: 900, h: 190 }, `{{couple.${role}.fullName}}`, { ...serif, fontSize: 76, textAlign: 'left' }, { animation: focus(350) }),
    text(`${id}-parents`, { x: 90, y: 1700, w: 760, h: 150 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}}\n{{couple.${role}.mother}}`, { ...sans, fontSize: 27, color: '$muted', textAlign: 'left' }, { animation: rise(450) }),
    rect(`${id}-ig-box`, { x: 90, y: 1880, w: 360, h: 72 }, { fill: '$surface', animation: fade(550) }),
    text(`${id}-ig`, { x: 90, y: 1900, w: 360, h: 34 }, `{{couple.${role}.instagram}}`, { ...sans, fontSize: 25, textAlign: 'center' }, { animation: fade(550) }),
  ];
}

/** One event as a row: name and time in serif on the left, place on the right, an arrow under it. */
function eventRow(id: string, kind: 'akad' | 'resepsi', top: number): DesignElementInput[] {
  return [
    text(`${id}-name`, { x: 90, y: top, w: 360, h: 130 }, `{{events.${kind}.name}}\n{{events.${kind}.time}}`, { ...serif, ...onLight, fontSize: 40, lineHeight: 1.2, letterSpacing: 0, textAlign: 'left' }, { animation: rise(0) }),
    text(`${id}-venue`, { x: 480, y: top, w: 510, h: 60 }, `{{events.${kind}.venue}}`, { ...sans, ...onLight, fontSize: 30, fontWeight: 500, textAlign: 'left' }, { animation: rise(120) }),
    text(`${id}-address`, { x: 480, y: top + 60, w: 510, h: 170 }, `{{events.${kind}.address}}`, { ...sans, ...onLight, fontSize: 28, textAlign: 'left' }, { animation: rise(200) }),
    ...arrow(`${id}-arrow`, 480, top + 270, 110, '$background'),
    line(`${id}-rule`, { x: 90, y: top + 340, w: 900 }, '$background', 1.5, { opacity: 0.3 }),
  ];
}

const look: BlockLook = {
  prefix: 'ln',
  heading,
  muted: { fontFamily: '$body', color: '$muted', lineHeight: 1.6, fontSize: 30, fontWeight: 400 },
  backgrounds: ['$background', '$surface'],
  surfaces: ['$surface', '$background'],
};

const QUOTE = 'Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.';

export const lensa: TemplateDefinition = {
  id: 'lensa',
  name: 'Lensa',
  category: 'sinematik',
  description:
    'Jurnal foto film: halaman hitam dan abu-abu berselang, serif klasik tegak berpadu miring, kolase cetakan foto kecil, daftar acara dua kolom berpanah, dan galeri arsip bernomor.',
  tags: ['sinematik', 'film', 'foto', 'editorial', 'serif', 'hitam', 'monokrom', 'modern', 'minimalis'],
  presentation: { mode: 'scroll', desktop: 'full' },
  variants: [
    {
      id: 'arang',
      name: 'Arang',
      theme: {
        colors: { primary: '#F2F0EC', secondary: '#D6D5D1', accent: '#B08A6C', background: '#0B0B0B', surface: '#1C1C1B', text: '#E8E6E1', muted: '#9E9C97' },
        fonts: FONTS,
      },
    },
    {
      id: 'kabut',
      name: 'Kabut',
      theme: {
        colors: { primary: '#1D1D1B', secondary: '#151514', accent: '#8A6A50', background: '#E2E1DD', surface: '#D2D1CC', text: '#262624', muted: '#6E6C67' },
        fonts: FONTS,
      },
    },
    {
      id: 'sepia',
      name: 'Sepia',
      theme: {
        colors: { primary: '#F3E9DA', secondary: '#E7DDCB', accent: '#C79B6D', background: '#17120E', surface: '#2A221B', text: '#EDE3D3', muted: '#A99A86' },
        fonts: FONTS,
      },
    },
    {
      id: 'malam',
      name: 'Malam',
      theme: {
        colors: { primary: '#EEF1F4', secondary: '#D5DAE0', accent: '#9DB3C8', background: '#0C1016', surface: '#1A2029', text: '#E3E8ED', muted: '#8E98A4' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    // Cover: a photo, the couple's names in italic, the guest at the bottom. "Pernikahan" and the date
    // share one line above the names, so longer nicknames can wrap to a second line freely.
    section('cover', 'cover', 1920, [
      ...backdrop('ln-cover', 1920, 0.35),
      text('ln-cover-of', { x: 90, y: 300, w: 900 }, 'Pernikahan', { ...sans, fontSize: 26, fontWeight: 500, textAlign: 'left' }, { animation: fade(200) }),
      text('ln-cover-names', { x: 30, y: 350, w: 1020, h: 300 }, '{{couple.groom.nickname}} – {{couple.bride.nickname}}', { ...italic, fontSize: 124, letterSpacing: -2, textAlign: 'center' }, { animation: focus(400) }),
      text('ln-cover-date', { x: 90, y: 300, w: 900 }, '{{events.akad.date}}', { ...sans, fontSize: 26, fontWeight: 500, letterSpacing: 1, textAlign: 'right' }, { animation: fade(700) }),
      text('ln-cover-dear', { x: 90, y: 1330, w: 900 }, 'Kepada Yth.,', { ...italic, fontSize: 44, textAlign: 'center' }, { animation: fade(900) }),
      text('ln-cover-guest', { x: 90, y: 1400, w: 900, h: 90 }, '{{guest.name}}', { ...serif, fontSize: 64, letterSpacing: -1, textAlign: 'center' }, { animation: focus(1000) }),
      text('ln-cover-note', { x: 140, y: 1510, w: 800 }, 'Mohon maaf apabila ada kesalahan penulisan nama dan gelar.', { ...sans, fontSize: 22, color: '$muted', textAlign: 'center' }, { animation: fade(1100) }),
      widget({ id: 'ln-music', type: 'widget', x: 920, y: 1740, width: 90, height: 90, widget: { kind: 'music', autoplay: true, loop: true } }),
    ]),

    // Opening: the names running across a photo, then the verse.
    section('opening', 'opening', 1920, [
      ...backdrop('ln-opening', 1920, 0.5),
      ...masthead('ln-opening', 'Pernikahan', '{{events.akad.date}}'),
      text('ln-opening-run', { x: 0, y: 250, w: 1080, h: 280 }, '{{couple.groom.nickname}} – {{couple.bride.nickname}} *', { ...italic, fontSize: 220, letterSpacing: -3, textAlign: 'left', lineHeight: 1.1 }, { animation: anim('marquee', 9000), name: 'Nama berjalan', bleed: true }),
      text('ln-opening-verse', { x: 90, y: 640, w: 820, h: 360 }, `“${QUOTE}”`, { ...sans, fontSize: 32, textAlign: 'left' }, { animation: rise(500) }),
      text('ln-opening-source', { x: 90, y: 1030, w: 900 }, '— QS. Ar-Rum: 21', { ...sans, fontSize: 26, color: '$muted', textAlign: 'left' }, { animation: fade(700) }),
    ]),

    // A quote among scattered small prints.
    section('kutipan', 'custom', 1920, [
      photo('ln-q-foto-1', { x: 70, y: 470, w: 300, h: 240 }, 0, { animation: rise(0), name: 'Foto kecil 1 (ganti dari tab Media)', parallax: 0.3 }),
      photo('ln-q-foto-2', { x: 610, y: 180, w: 230, h: 300 }, 0, { animation: rise(200), name: 'Foto kecil 2 (ganti dari tab Media)', parallax: 0.5 }),
      photo('ln-q-foto-3', { x: 700, y: 1240, w: 260, h: 340 }, 0, { animation: rise(300), name: 'Foto kecil 3 (ganti dari tab Media)', parallax: -0.3 }),
      photo('ln-q-foto-4', { x: 150, y: 1430, w: 220, h: 160 }, 0, { animation: rise(400), name: 'Foto kecil 4 (ganti dari tab Media)', parallax: 0.2 }),
      text('ln-q-1', { x: 40, y: 720, w: 1000 }, 'Cinta bukan saling', { ...serif, color: '$accent', fontSize: 84, textAlign: 'center' }, { animation: focus(300) }),
      text('ln-q-2', { x: 40, y: 830, w: 1000 }, 'menatap, melainkan', { ...italic, color: '$accent', fontSize: 84, textAlign: 'center' }, { animation: focus(450) }),
      text('ln-q-3', { x: 40, y: 940, w: 1000 }, 'memandang ke arah', { ...serif, color: '$accent', fontSize: 84, textAlign: 'center' }, { animation: focus(600) }),
      text('ln-q-4', { x: 40, y: 1050, w: 1000 }, 'yang sama.', { ...italic, color: '$accent', fontSize: 84, textAlign: 'center' }, { animation: focus(750) }),
    ]),

    section('couple', 'couple', 2010, person('ln-groom', 'groom', 'Mempelai Pria', 90)),
    section('couple-bride', 'custom', 2010, person('ln-bride', 'bride', 'Mempelai Wanita', 180)),

    // Countdown: a print in the middle, a faint italic word behind it, big serif numbers.
    section('countdown', 'countdown', 1500, [
      text('ln-cd-word', { x: -300, y: 330, w: 1680, h: 300 }, 'selamanya', { ...italic, fontSize: 280, color: '$muted', textAlign: 'center' }, { opacity: 0.25, animation: drift(0) }),
      photo('ln-cd-foto', { x: cx(440), y: 140, w: 440, h: 600 }, 0, { animation: rise(200), name: 'Foto hitung mundur (ganti dari tab Media)' }),
      widget({
        id: 'ln-cd-widget',
        type: 'widget',
        x: 90,
        y: 840,
        width: 900,
        height: 420,
        widget: { kind: 'countdown', event: 'akad', finishedText: 'Hari bahagia telah tiba', calendarButton: true, calendarText: 'Simpan ke Kalender' },
        style: { fontFamily: '$heading', surface: '$background', accent: '$accent', fontSize: 34 },
        animation: rise(300),
      }),
      text('ln-cd-note', { x: 90, y: 1330, w: 900 }, 'Menuju hari bahagia', { ...caps, color: '$muted', textAlign: 'center' }, { animation: fade(500) }),
    ]),

    // Events on the pale page: "Detail / Acara", the date in big serif, then a two-column list.
    section('event', 'event', 2310, [
      text('ln-ev-label', { x: 90, y: 130, w: 600, h: 150 }, 'Detail\n/ Acara', { ...sans, ...onLight, fontSize: 52, lineHeight: 1.2, textAlign: 'left' }, { animation: fade(0) }),
      text('ln-ev-date', { x: 90, y: 340, w: 900, h: 260 }, '{{events.akad.date}}', { ...serif, ...onLight, fontSize: 104, textAlign: 'left' }, { animation: focus(200) }),
      line('ln-ev-top', { x: 90, y: 660, w: 900 }, '$background', 1.5, { opacity: 0.3 }),
      ...eventRow('ln-akad', 'akad', 720),
      ...eventRow('ln-resepsi', 'resepsi', 1120),
      text('ln-ev-map-label', { x: 90, y: 1530, w: 900 }, 'Peta lokasi resepsi', { ...serif, ...onLight, fontSize: 40, letterSpacing: 0, textAlign: 'left' }, { animation: rise(0) }),
      widget({
        id: 'ln-map',
        type: 'widget',
        x: 90,
        y: 1610,
        width: 900,
        height: 560,
        widget: { kind: 'map', event: 'resepsi', buttonText: 'Buka Google Maps' },
        style: { color: '$background', accent: '$accent', surface: '$secondary' },
        animation: rise(200),
      }),
    ], '$secondary'),

    storySection(look, 0),

    // Gallery on the pale page: a small caps label, a serif line, then the numbered archive.
    section('gallery', 'gallery', 3160, [
      text('ln-gal-label', { x: 90, y: 150, w: 900 }, 'Arsip kecil kami', { ...caps, ...onLight, textAlign: 'left' }, { animation: fade(0) }),
      text('ln-gal-title', { x: 90, y: 210, w: 900, h: 220 }, 'Potret yang\nkami simpan.', { ...serif, ...onLight, fontSize: 92, textAlign: 'left' }, { animation: focus(150) }),
      text('ln-gal-sub', { x: 90, y: 460, w: 900, h: 100 }, 'Dipotret apa adanya / disimpan dengan sepenuh hati\nUntuk dikenang / hari ini dan nanti', { ...sans, ...onLight, fontSize: 26, textAlign: 'left' }, { animation: rise(300) }),
      widget({
        id: 'ln-gallery-widget',
        type: 'widget',
        x: 60,
        y: 600,
        width: 960,
        height: 2480,
        widget: { kind: 'gallery', images: [], layout: 'film', columns: 2, gap: 40, radius: 0, autoplay: false },
        style: { color: '$background', fontFamily: '$heading', fontSize: 40 },
        animation: fade(200),
      }),
    ], '$secondary'),

    rsvpSection(look, 0),
    wishesSection(look, 1),
    giftSection(look, 0),

    // Closing: "Terima [print] kasih", a note, the couple.
    section('closing', 'closing', 1920, [
      ...masthead('ln-closing', 'Sampai jumpa di hari bahagia', '{{couple.groom.nickname}} & {{couple.bride.nickname}}'),
      photo('ln-cl-top', { x: 90, y: 230, w: 380, h: 300 }, 0, { animation: rise(0), name: 'Foto penutup atas (ganti dari tab Media)', parallax: 0.2 }),
      text('ln-cl-1', { x: 70, y: 700, w: 420 }, 'Terima', { ...serif, fontSize: 132, textAlign: 'left' }, { animation: focus(0) }),
      photo('ln-cl-foto', { x: 510, y: 722, w: 176, h: 116 }, 0, { animation: rise(200), name: 'Foto penutup (ganti dari tab Media)' }),
      text('ln-cl-2', { x: 700, y: 700, w: 330 }, 'kasih', { ...italic, fontSize: 132, textAlign: 'left' }, { animation: focus(350) }),
      text('ln-cl-note', { x: 90, y: 950, w: 900, h: 250 }, 'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.', { ...sans, fontSize: 32, textAlign: 'left' }, { animation: rise(500) }),
      text('ln-cl-names', { x: 90, y: 1300, w: 900, h: 110 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...italic, fontSize: 80, textAlign: 'left' }, { animation: focus(700) }),
      line('ln-cl-rule', { x: 90, y: 1740, w: 900 }, '$text', 1.5, { opacity: 0.3 }),
      text('ln-cl-foot-l', { x: 90, y: 1780, w: 450 }, 'Sampai jumpa', { ...caps, fontSize: 18, color: '$muted', textAlign: 'left' }, { animation: fade(900) }),
      text('ln-cl-foot-r', { x: 540, y: 1780, w: 450 }, '{{events.akad.date}}', { ...caps, fontSize: 18, color: '$muted', textAlign: 'right' }, { animation: fade(1000) }),
    ]),
  ],
};
