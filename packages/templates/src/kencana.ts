import type { DesignElementInput, WidgetElement } from '@wedding/design-schema';
import { anim, cx, orn, photo, rect, section, text } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Kencana: antique gold frames. A carved frame around the cover and the closing words, rose-cornered
 * frames around the couple, acanthus corners and fleur-de-lis dividers, all traced artwork with a
 * metallic sheen in the theme's accent colour. Playfair capitals and Allura script on deep tones.
 */

const FONTS = { heading: 'Playfair Display', body: 'Cormorant Garamond', script: 'Allura' };

const body = { fontFamily: '$body', color: '$text', lineHeight: 1.45 } as const;
const muted = { ...body, color: '$muted' } as const;
const caps = { fontFamily: '$heading', color: '$accent', letterSpacing: 8, textTransform: 'uppercase' } as const;
const script = { fontFamily: '$script', color: '$primary', lineHeight: 1 } as const;

const rise = (delay = 0, duration = 1600) => anim('slide-up', duration, delay);
const soft = (delay = 0, duration = 2000) => anim('fade', duration, delay);

type WidgetInput = Omit<WidgetElement, 'rotation' | 'opacity' | 'locked' | 'hidden' | 'style' | 'widget'> & {
  widget: Extract<DesignElementInput, { type: 'widget' }>['widget'];
  style?: Partial<WidgetElement['style']>;
};
const widget = (w: WidgetInput): DesignElementInput => w as DesignElementInput;

/** Acanthus corners in all four corners of a section. */
function corners(prefix: string, height: number, size = 230): DesignElementInput[] {
  const h = Math.round((size * 600) / 587);
  const at = (id: string, x: number, y: number, rotation: number, delay: number) =>
    orn(`${prefix}-${id}`, 'sudut-akantus', { x, y, w: size }, { rotation, opacity: 0.9, animation: soft(delay) });
  return [
    at('sudut-tl', 24, 24, 90, 0),
    at('sudut-tr', 1056 - size, 24, 180, 150),
    at('sudut-br', 1056 - size, height - h - 24, 270, 300),
    at('sudut-bl', 24, height - h - 24, 0, 450),
  ];
}

/** Gold label, script title and a fleur-de-lis divider. */
function heading(prefix: string, label: string, title: string, top: number, size = 100): DesignElementInput[] {
  return [
    text(`${prefix}-label`, { x: cx(860), y: top, w: 860 }, label, { ...caps, fontSize: 30 }, { animation: rise(0) }),
    text(`${prefix}-title`, { x: cx(960), y: top + 60, w: 960 }, title, { ...script, fontSize: size, lineHeight: 1.25 }, { animation: rise(200) }),
    orn(`${prefix}-pembatas`, 'pembatas-kembang', { x: cx(380), y: top + 90 + Math.round(size * 1.3), w: 380 }, { animation: anim('zoom-in', 1400, 400) }),
  ];
}

function person(prefix: string, role: 'groom' | 'bride', top: number): DesignElementInput[] {
  return [
    photo(`${prefix}-photo`, { x: 345, y: top + 140, w: 390, h: 560 }, 0, { animation: anim('zoom-out', 1800, 100) }),
    orn(`${prefix}-frame`, 'bingkai-mawar', { x: 270, y: top, w: 540 }, { animation: soft(0) }),
    text(`${prefix}-nick`, { x: cx(900), y: top + 880, w: 900 }, `{{couple.${role}.nickname}}`, { ...script, fontSize: 120 }, { animation: rise(100) }),
    text(`${prefix}-name`, { x: cx(940), y: top + 1030, w: 940 }, `{{couple.${role}.name}}`, { ...caps, fontSize: 36, letterSpacing: 3, color: '$text', lineHeight: 1.3 }, { animation: rise(250) }),
    text(`${prefix}-parents`, { x: cx(860), y: top + 1100, w: 860 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...muted, fontSize: 34 }, { animation: rise(400) }),
  ];
}

function eventCard(prefix: string, kind: 'akad' | 'resepsi', title: string, top: number): DesignElementInput[] {
  return [
    rect(`${prefix}-card`, { x: 110, y: top, w: 860, h: 820 }, { fill: '$surface', stroke: { color: '$accent', width: 2 }, animation: soft(0, 1600) }),
    rect(`${prefix}-card-inner`, { x: 132, y: top + 22, w: 816, h: 776 }, { stroke: { color: '$accent', width: 1 } }),
    orn(`${prefix}-lili`, 'pembatas-lili', { x: cx(260), y: top - 72, w: 260 }, { animation: anim('slide-down', 1400, 200) }),
    text(`${prefix}-title`, { x: cx(640), y: top + 160, w: 640 }, title, { ...script, fontSize: 100, lineHeight: 1.25 }, { animation: rise(200) }),
    text(`${prefix}-date`, { x: cx(640), y: top + 320, w: 640 }, `{{events.${kind}.date}}`, { ...caps, fontSize: 32, letterSpacing: 3, color: '$text', lineHeight: 1.3 }, { animation: rise(350) }),
    text(`${prefix}-time`, { x: cx(640), y: top + 390, w: 640 }, `{{events.${kind}.time}}`, { ...muted, fontSize: 36, lineHeight: 1.3 }, { animation: rise(450) }),
    orn(`${prefix}-garis`, 'garis-wajik', { x: cx(420), y: top + 470, w: 420 }, { animation: anim('zoom-in', 1200, 500) }),
    text(`${prefix}-venue`, { x: cx(640), y: top + 530, w: 640 }, `{{events.${kind}.venue}}`, { ...caps, fontSize: 30, letterSpacing: 3, color: '$primary' }, { animation: rise(550) }),
    text(`${prefix}-address`, { x: cx(640), y: top + 600, w: 640, h: 150 }, `{{events.${kind}.address}}`, { ...muted, fontSize: 32 }, { animation: rise(650) }),
  ];
}

/** A carved frame filling a full-height section, with the words inside. */
function framed(prefix: string, frame: 'bingkai-antik' | 'bingkai-ukir'): DesignElementInput {
  return orn(`${prefix}-bingkai`, frame, { x: 70, y: 130, w: 940 }, { animation: anim('zoom-out', 2200, 0) });
}

export const kencana: TemplateDefinition = {
  id: 'kencana',
  name: 'Kencana',
  category: 'klasik',
  description: 'Bingkai antik berkilau emas: bingkai ukir di sampul, bingkai mawar untuk foto mempelai, sudut akantus dan pembatas lili.',
  tags: ['emas', 'gold', 'vintage', 'mewah', 'klasik', 'bingkai', 'hitam', 'elegan'],
  variants: [
    {
      id: 'hitam-emas',
      name: 'Hitam Emas',
      theme: {
        colors: { primary: '#E6C65C', secondary: '#0C0C0C', accent: '#D4AF37', background: '#141414', surface: '#1E1E1E', text: '#F3EBD8', muted: '#BFB49A' },
        fonts: FONTS,
      },
    },
    {
      id: 'biru-emas',
      name: 'Biru Emas',
      theme: {
        colors: { primary: '#E9CC7E', secondary: '#0A1426', accent: '#D6B25E', background: '#0F1B33', surface: '#172644', text: '#F1EADB', muted: '#B9B29E' },
        fonts: FONTS,
      },
    },
    {
      id: 'zamrud-emas',
      name: 'Zamrud Emas',
      theme: {
        colors: { primary: '#EBCB80', secondary: '#0A2C22', accent: '#D9B45F', background: '#0E3B2E', surface: '#134A3A', text: '#F3EEDD', muted: '#BFC2A6' },
        fonts: FONTS,
      },
    },
    {
      id: 'gading-emas',
      name: 'Gading Emas',
      theme: {
        colors: { primary: '#8A6A2A', secondary: '#EADFC8', accent: '#B08A3E', background: '#F7F1E5', surface: '#FFFBF2', text: '#3B3125', muted: '#84765F' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      framed('kc-cover', 'bingkai-antik'),
      // The couple's photo in a rounded window under the frame's crest, the words below it.
      photo('kc-cover-photo', { x: 380, y: 330, w: 320, h: 420 }, 160, { animation: anim('zoom-out', 2000, 300), name: 'Foto sampul (ganti dari tab Media)' }),
      text('kc-cover-label', { x: cx(700), y: 775, w: 700 }, 'The Wedding of', { ...caps, fontSize: 30, letterSpacing: 10 }, { animation: rise(500) }),
      text('kc-cover-names', { x: cx(720), y: 830, w: 720 }, '{{couple.groom.nickname}}\n&\n{{couple.bride.nickname}}', { ...script, fontSize: 96 }, { animation: anim('letters', 1800, 700) }),
      orn('kc-cover-pembatas', 'pembatas-ukir', { x: cx(400), y: 1150, w: 400 }, { animation: anim('zoom-in', 1400, 1000) }),
      text('kc-cover-date', { x: cx(700), y: 1290, w: 700 }, '{{events.akad.date}}', { ...caps, fontSize: 32, letterSpacing: 4, color: '$text', lineHeight: 1.3 }, { animation: rise(1100) }),
      text('kc-cover-guest', { x: cx(700), y: 1360, w: 700 }, 'Kepada Yth.\n{{guest.name}}', { ...body, fontSize: 36, lineHeight: 1.3 }, { animation: rise(1300) }),
      widget({ id: 'kc-music', type: 'widget', x: 940, y: 24, width: 110, height: 110, widget: { kind: 'music', autoplay: true, loop: true } }),
    ]),
    section('opening', 'opening', 1300, [
      ...corners('kc-opening', 1300),
      orn('kc-opening-lili', 'lambang-lili', { x: cx(320), y: 120, w: 320 }, { animation: anim('zoom-in', 1600) }),
      text(
        'kc-opening-quote',
        { x: cx(780), y: 420, w: 780, h: 470 },
        'Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.',
        { ...body, fontSize: 42, fontStyle: 'italic', lineHeight: 1.5 },
        { animation: rise(200, 2000) },
      ),
      text('kc-opening-source', { x: cx(600), y: 940, w: 600 }, 'QS. Ar-Rum: 21', { ...caps, fontSize: 28, letterSpacing: 4 }, { animation: rise(600) }),
      orn('kc-opening-garis', 'garis-wajik', { x: cx(480), y: 1040, w: 480 }, { animation: soft(800) }),
    ], '$surface'),
    section('couple', 'couple', 3330, [
      ...heading('kc-couple', 'Mempelai', 'Dua Insan, Satu Ikatan', 110),
      text('kc-couple-intro', { x: cx(760), y: 480, w: 760, h: 150 }, 'Dengan memohon rahmat Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan pernikahan putra-putri kami:', { ...muted, fontSize: 34 }, { animation: rise(300) }),
      ...person('kc-groom', 'groom', 680),
      orn('kc-couple-ulir-l', 'ulir-akantus-kiri', { x: 120, y: 1930, w: 260 }, { animation: anim('slide-right', 1600), parallax: -0.15 }),
      text('kc-couple-and', { x: cx(300), y: 1900, w: 300 }, '&', { ...script, fontSize: 150, color: '$accent' }, { animation: anim('zoom-in', 1400) }),
      orn('kc-couple-ulir-r', 'ulir-akantus-kanan', { x: 700, y: 1930, w: 260 }, { animation: anim('slide-left', 1600), parallax: -0.15 }),
      ...person('kc-bride', 'bride', 2090),
    ]),
    section('countdown', 'countdown', 1000, [
      ...corners('kc-countdown', 1000, 200),
      ...heading('kc-countdown', 'Save the Date', 'Menuju Hari Bahagia', 130, 86),
      widget({
        id: 'kc-countdown-widget',
        type: 'widget',
        x: 120,
        y: 520,
        width: 840,
        height: 250,
        widget: { kind: 'countdown', event: 'akad', finishedText: 'Hari bahagia telah tiba' },
        style: { surface: '$background', fontSize: 30 },
        animation: rise(300),
      }),
      text('kc-countdown-date', { x: cx(760), y: 810, w: 760 }, '{{events.akad.date}}', { ...caps, fontSize: 30, letterSpacing: 4, color: '$text' }, { animation: rise(500) }),
    ], '$surface'),
    section('event', 'event', 3060, [
      ...heading('kc-event', 'Rangkaian Acara', 'Dengan Penuh Sukacita', 110, 90),
      ...eventCard('kc-akad', 'akad', 'Akad Nikah', 520),
      ...eventCard('kc-resepsi', 'resepsi', 'Resepsi', 1480),
      text('kc-map-label', { x: cx(860), y: 2400, w: 860 }, 'Lokasi Resepsi', { ...caps, fontSize: 30 }, { animation: rise(0) }),
      widget({
        id: 'kc-map',
        type: 'widget',
        x: 90,
        y: 2460,
        width: 900,
        height: 540,
        widget: { kind: 'map', event: 'resepsi', buttonText: 'Buka Google Maps' },
        style: { surface: '$surface' },
        animation: soft(200),
      }),
    ]),
    section('story', 'story', 1700, [
      ...heading('kc-story', 'Perjalanan Cinta', 'Kisah Kami', 110),
      orn('kc-story-tiang-l', 'tiang-ukir', { x: 50, y: 620, w: 70 }, { animation: soft(300) }),
      orn('kc-story-tiang-r', 'tiang-ukir', { x: 960, y: 620, w: 70 }, { animation: soft(300) }),
      widget({
        id: 'kc-story-widget',
        type: 'widget',
        x: 140,
        y: 560,
        width: 800,
        height: 1040,
        widget: {
          kind: 'story',
          items: [
            { date: '2021', title: 'Pertemuan', text: 'Sebuah perkenalan sederhana yang perlahan tumbuh menjadi persahabatan, lalu cinta.' },
            { date: '2025', title: 'Lamaran', text: 'Di hadapan kedua keluarga, kami memantapkan niat untuk melangkah bersama.' },
            { date: '2026', title: 'Pernikahan', text: 'Dengan restu orang tua, kami mengikat janji suci dalam pernikahan.' },
          ],
        },
        style: { surface: '$background' },
        animation: rise(300),
      }),
    ], '$surface'),
    section('gallery', 'gallery', 1540, [
      ...heading('kc-gallery', 'Galeri', 'Potret Bahagia', 110),
      widget({
        id: 'kc-gallery-widget',
        type: 'widget',
        x: 60,
        y: 480,
        width: 960,
        height: 1000,
        widget: { kind: 'gallery', images: [], layout: 'grid', columns: 2, gap: 16, radius: 0 },
        animation: soft(200),
      }),
    ]),
    section('rsvp', 'rsvp', 1300, [
      ...heading('kc-rsvp', 'RSVP', 'Konfirmasi Kehadiran', 110, 90),
      text('kc-rsvp-text', { x: cx(760), y: 460, w: 760, h: 110 }, 'Mohon kesediaan Bapak/Ibu/Saudara/i untuk mengonfirmasi kehadiran.', { ...muted, fontSize: 34 }, { animation: rise(300) }),
      widget({
        id: 'kc-rsvp-widget',
        type: 'widget',
        x: 140,
        y: 590,
        width: 800,
        height: 680,
        widget: { kind: 'rsvp', allowMaybe: true, askPax: true },
        style: { surface: '$background' },
        animation: rise(400),
      }),
    ], '$surface'),
    section('wishes', 'wishes', 1900, [
      ...heading('kc-wishes', 'Ucapan & Doa', 'Untuk Kedua Mempelai', 110, 90),
      widget({
        id: 'kc-wishes-widget',
        type: 'widget',
        x: 60,
        y: 470,
        width: 960,
        height: 1380,
        widget: { kind: 'wishes', allowAudio: true, allowVideo: true, maxAudioSeconds: 60, maxVideoSeconds: 30 },
        style: { surface: '$surface' },
        animation: soft(200),
      }),
    ]),
    section('gift', 'gift', 1320, [
      ...heading('kc-gift', 'Amplop Digital', 'Tanda Kasih', 110),
      text('kc-gift-text', { x: cx(780), y: 480, w: 780, h: 160 }, 'Kehadiran dan doa restu Anda adalah hadiah terindah bagi kami. Bila ingin memberikan tanda kasih, dapat melalui:', { ...muted, fontSize: 34 }, { animation: rise(300) }),
      widget({
        id: 'kc-gift-widget',
        type: 'widget',
        x: 90,
        y: 640,
        width: 900,
        height: 640,
        widget: { kind: 'gift', accounts: [], address: '' },
        style: { surface: '$background' },
        animation: rise(400),
      }),
    ], '$surface'),
    section('closing', 'closing', 1920, [
      framed('kc-closing', 'bingkai-ukir'),
      // Everything sits above the frame's lower scrolls, the family line kept narrow and on two lines.
      text('kc-closing-title', { x: cx(700), y: 440, w: 700 }, 'Terima Kasih', { ...script, fontSize: 120, lineHeight: 1.25 }, { animation: rise(200) }),
      text('kc-closing-text', { x: cx(660), y: 620, w: 660, h: 240 }, 'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.', { ...body, fontSize: 38 }, { animation: rise(400) }),
      orn('kc-closing-pembatas', 'pembatas-lili', { x: cx(320), y: 880, w: 320 }, { animation: anim('zoom-in', 1400, 500) }),
      text('kc-closing-label', { x: cx(700), y: 1070, w: 700 }, 'Kami yang berbahagia', { ...caps, fontSize: 28 }, { animation: rise(600) }),
      text('kc-closing-names', { x: cx(720), y: 1120, w: 720 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...script, fontSize: 96 }, { animation: anim('letters', 1600, 700) }),
      text('kc-closing-family', { x: cx(560), y: 1250, w: 560 }, 'Keluarga {{couple.groom.father}}\n& Keluarga {{couple.bride.father}}', { ...muted, fontSize: 30 }, { animation: rise(900) }),
    ], '$background'),
  ],
};
