import type { DesignElementInput, WidgetElement } from '@wedding/design-schema';
import { anim, cx, ellipse, orn, photo, rect, section, text } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Taman Sari: a Javanese garden. Hanging golden blossoms, banana trees, janur, a joglo and a
 * gunungan, butterflies and jasmine strings, all built-in ornaments that follow the theme colours.
 * Slow fade-and-rise entrances, foliage drifting with the scroll.
 */

const FONTS = { heading: 'Marcellus', body: 'Marcellus', script: 'Great Vibes' };

const body = { fontFamily: '$body', color: '$text', lineHeight: 1.5 } as const;
const muted = { ...body, color: '$muted' } as const;
const caps = { fontFamily: '$heading', color: '$muted', letterSpacing: 8, textTransform: 'uppercase' } as const;
const script = { fontFamily: '$script', color: '$primary', lineHeight: 1 } as const;

/** The house style: slow fade-and-rise. */
const rise = (delay = 0, duration = 1800) => anim('slide-up', duration, delay);
const soft = (delay = 0, duration = 2200) => anim('fade', duration, delay);

type WidgetInput = Omit<WidgetElement, 'rotation' | 'opacity' | 'locked' | 'hidden' | 'style' | 'widget'> & {
  widget: Extract<DesignElementInput, { type: 'widget' }>['widget'];
  style?: Partial<WidgetElement['style']>;
};
const widget = (w: WidgetInput): DesignElementInput => w as DesignElementInput;

/** Small caps label + script heading, centred. */
function heading(prefix: string, label: string, title: string, top: number, size = 96): DesignElementInput[] {
  return [
    text(`${prefix}-label`, { x: cx(860), y: top, w: 860 }, label, { ...caps, fontSize: 32 }, { animation: rise(0) }),
    text(`${prefix}-title`, { x: cx(960), y: top + 60, w: 960 }, title, { ...script, fontSize: size, lineHeight: 1.2 }, { animation: rise(200) }),
  ];
}

function person(prefix: string, role: 'groom' | 'bride', top: number, butterflyLeft: boolean): DesignElementInput[] {
  return [
    photo(`${prefix}-photo`, { x: 340, y: top + 40, w: 400, h: 560 }, 200, { animation: soft(0) }),
    orn(`${prefix}-frame`, 'bingkai-kapsul', { x: 300, y: top, w: 480 }, { animation: soft(200) }),
    orn(`${prefix}-butterfly`, butterflyLeft ? 'kupu-kupu-kanan' : 'kupu-kupu-kiri', { x: butterflyLeft ? 150 : 790, y: top + 60, w: 140 }, {
      rotation: butterflyLeft ? -12 : 12,
      animation: anim('zoom-in', 1600, 600),
      parallax: -0.3,
    }),
    text(`${prefix}-nick`, { x: cx(900), y: top + 670, w: 900 }, `{{couple.${role}.nickname}}`, { ...script, fontSize: 110 }, { animation: rise(100) }),
    text(`${prefix}-name`, { x: cx(940), y: top + 810, w: 940 }, `{{couple.${role}.name}}`, { ...body, fontSize: 44, color: '$text', lineHeight: 1.2 }, { animation: rise(250) }),
    text(`${prefix}-parents`, { x: cx(860), y: top + 890, w: 860 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...muted, fontSize: 32, lineHeight: 1.45 }, { animation: rise(400) }),
  ];
}

function eventCard(prefix: string, kind: 'akad' | 'resepsi', title: string, top: number): DesignElementInput[] {
  return [
    rect(`${prefix}-card`, { x: 110, y: top, w: 860, h: 860 }, { fill: '$surface', stroke: { color: '$secondary', width: 2 }, radius: 60, animation: soft(0, 1600) }),
    orn(`${prefix}-ronce-l`, 'ronce-melati', { x: 160, y: top, w: 70 }, { animation: anim('slide-down', 1800, 300) }),
    orn(`${prefix}-ronce-r`, 'ronce-melati', { x: 850, y: top, w: 70 }, { animation: anim('slide-down', 1800, 300) }),
    orn(`${prefix}-bunga`, 'bunga', { x: cx(150), y: top - 70, w: 150 }, { animation: anim('zoom-in', 1400, 200) }),
    text(`${prefix}-title`, { x: cx(620), y: top + 130, w: 620 }, title, { ...script, fontSize: 96, lineHeight: 1.2 }, { animation: rise(200) }),
    text(`${prefix}-date`, { x: cx(600), y: top + 290, w: 600 }, `{{events.${kind}.date}}`, { ...body, fontSize: 40, lineHeight: 1.2 }, { animation: rise(350) }),
    text(`${prefix}-time`, { x: cx(600), y: top + 360, w: 600 }, `{{events.${kind}.time}}`, { ...muted, fontSize: 36, lineHeight: 1.2 }, { animation: rise(450) }),
    orn(`${prefix}-kalung`, 'sulur-kalung', { x: cx(360), y: top + 420, w: 360 }, { animation: soft(500) }),
    text(`${prefix}-venue`, { x: cx(600), y: top + 560, w: 600 }, `{{events.${kind}.venue}}`, { ...caps, fontSize: 34, letterSpacing: 3, color: '$text' }, { animation: rise(550) }),
    text(`${prefix}-address`, { x: cx(600), y: top + 640, w: 600, h: 150 }, `{{events.${kind}.address}}`, { ...muted, fontSize: 30, lineHeight: 1.45 }, { animation: rise(650) }),
  ];
}

/** Bottom-of-section garden: banana tree, flowering tree and the grass strip. */
function garden(prefix: string, height: number): DesignElementInput[] {
  return [
    orn(`${prefix}-pisang`, 'pisang-kiri', { x: -150, y: height - 740, w: 460 }, { animation: anim('slide-right', 2000, 300), parallax: 0.15 }),
    orn(`${prefix}-pohon`, 'pohon-bunga-kanan', { x: 740, y: height - 640, w: 420 }, { animation: anim('slide-left', 2000, 400), parallax: 0.15 }),
    orn(`${prefix}-semak`, 'semak', { x: 0, y: height - 320, w: 1080 }, { animation: soft(200) }),
  ];
}

/** Hanging golden blossoms in both top corners. */
function blossoms(prefix: string, width: number, delay = 300): DesignElementInput[] {
  return [
    orn(`${prefix}-ranting-l`, 'ranting-bunga-kiri', { x: -30, y: 0, w: width }, { animation: anim('slide-right', 2000, delay), parallax: 0.25 }),
    orn(`${prefix}-ranting-r`, 'ranting-bunga-kanan', { x: 1110 - width, y: 0, w: width }, { animation: anim('slide-left', 2000, delay), parallax: 0.25 }),
  ];
}

export const tamanSari: TemplateDefinition = {
  id: 'taman-sari',
  name: 'Taman Sari',
  category: 'taman',
  description: 'Taman Jawa yang teduh: bunga kuning menjuntai, pohon pisang, janur, joglo, kupu-kupu, dan ronce melati.',
  tags: ['taman', 'floral', 'jawa', 'kupu-kupu', 'melati', 'lilac', 'garden'],
  variants: [
    {
      id: 'lilac',
      name: 'Lilac',
      theme: {
        colors: { primary: '#6E5A8A', secondary: '#8C9A6C', accent: '#E3BC4E', background: '#F4EDF5', surface: '#FDF9FC', text: '#4B3F5C', muted: '#7D7190' },
        fonts: FONTS,
      },
    },
    {
      id: 'daun',
      name: 'Hijau Daun',
      theme: {
        colors: { primary: '#4F6B45', secondary: '#7E9A6A', accent: '#E2B84F', background: '#EEF2E6', surface: '#FAFBF5', text: '#2F3B29', muted: '#6D7A62' },
        fonts: FONTS,
      },
    },
    {
      id: 'gading',
      name: 'Gading',
      theme: {
        colors: { primary: '#8A5A3B', secondary: '#8E9B6A', accent: '#D9A441', background: '#F7F0E3', surface: '#FFFBF3', text: '#4A3A2A', muted: '#8A7660' },
        fonts: FONTS,
      },
    },
    {
      id: 'wengi',
      name: 'Wengi',
      theme: {
        colors: { primary: '#E7D3A1', secondary: '#7F9870', accent: '#E8C55A', background: '#22203A', surface: '#2D2A48', text: '#EEE8F6', muted: '#A79DC0' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      // The glow sits behind the couple's photo, a butterfly on its corner.
      orn('ts-cover-glow', 'pendar', { x: 140, y: 140, w: 800 }, { animation: soft(0) }),
      ...blossoms('ts-cover', 440),
      ...garden('ts-cover', 1920),
      photo('ts-cover-photo', { x: 380, y: 330, w: 320, h: 420 }, 160, { animation: anim('zoom-out', 2000, 300), name: 'Foto sampul (ganti dari tab Media)' }),
      orn('ts-cover-kupu', 'kupu-kupu-kiri', { x: 650, y: 300, w: 150 }, { rotation: 12, animation: anim('zoom-in', 1600, 1200), parallax: -0.35 }),
      orn('ts-cover-kupu-2', 'kupu-kupu-kanan', { x: 130, y: 1250, w: 110 }, { rotation: -10, animation: anim('zoom-in', 1600, 1500), parallax: -0.25 }),
      text('ts-cover-label', { x: cx(860), y: 790, w: 860 }, 'The Wedding of', { ...caps, fontSize: 32, letterSpacing: 10 }, { animation: rise(300) }),
      text('ts-cover-names', { x: cx(960), y: 855, w: 960 }, '{{couple.groom.nickname}}\n&\n{{couple.bride.nickname}}', { ...script, fontSize: 112 }, { animation: anim('letters', 1800, 600) }),
      text('ts-cover-date', { x: cx(860), y: 1255, w: 860 }, '{{events.akad.date}}', { ...body, fontSize: 40, lineHeight: 1.2 }, { animation: rise(1000) }),
      orn('ts-cover-sulur', 'sulur-kalung', { x: cx(420), y: 1300, w: 420 }, { animation: soft(1100) }),
      text('ts-cover-guest', { x: cx(640), y: 1450, w: 640 }, 'Kepada Yth.\nBapak/Ibu/Saudara/i\n{{guest.name}}', { ...body, fontSize: 34, lineHeight: 1.4 }, { animation: rise(1300) }),
      widget({ id: 'ts-music', type: 'widget', x: 910, y: 1750, width: 130, height: 130, widget: { kind: 'music', autoplay: true, loop: true } }),
    ]),
    section('opening', 'opening', 1300, [
      orn('ts-opening-sudut', 'sudut-bunga-kiri', { x: 0, y: 0, w: 380 }, { animation: soft(0) }),
      orn('ts-opening-sudut-2', 'sudut-bunga-kiri', { x: 700, y: 920, w: 380 }, { rotation: 180, animation: soft(300) }),
      orn('ts-opening-bunga', 'bunga', { x: cx(150), y: 150, w: 150 }, { animation: anim('zoom-in', 1400) }),
      orn('ts-opening-kupu', 'kupu-kupu-kiri', { x: 800, y: 220, w: 120 }, { rotation: 10, animation: anim('zoom-in', 1600, 800), parallax: -0.3 }),
      text(
        'ts-opening-quote',
        { x: cx(820), y: 360, w: 820, h: 460 },
        'Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.',
        { ...body, fontSize: 38, lineHeight: 1.6 },
        { animation: rise(200, 2200) },
      ),
      text('ts-opening-source', { x: cx(600), y: 860, w: 600 }, 'QS. Ar-Rum: 21', { ...caps, fontSize: 32, letterSpacing: 4, color: '$primary' }, { animation: rise(600) }),
    ], '$surface'),
    section('couple', 'couple', 2900, [
      orn('ts-couple-janur-l', 'janur-kiri', { x: -40, y: 40, w: 300 }, { opacity: 0.95, animation: anim('slide-right', 2000, 200), parallax: 0.2 }),
      orn('ts-couple-janur-r', 'janur-kanan', { x: 820, y: 40, w: 300 }, { opacity: 0.95, animation: anim('slide-left', 2000, 200), parallax: 0.2 }),
      ...heading('ts-couple', 'Mempelai', 'Dua Hati, Satu Janji', 120),
      text('ts-couple-intro', { x: cx(720), y: 360, w: 720, h: 170 }, 'Dengan memohon rahmat dan ridho Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan pernikahan putra-putri kami:', { ...muted, fontSize: 32 }, { animation: rise(400) }),
      ...person('ts-groom', 'groom', 580, false),
      text('ts-couple-and', { x: cx(300), y: 1600, w: 300 }, '&', { ...script, fontSize: 150, color: '$accent' }, { animation: anim('zoom-in', 1400), parallax: -0.2 }),
      ...person('ts-bride', 'bride', 1800, true),
    ]),
    section('countdown', 'countdown', 1100, [
      orn('ts-countdown-glow', 'pendar', { x: 140, y: 140, w: 800 }, { animation: soft(0) }),
      ...blossoms('ts-countdown', 260, 0),
      ...heading('ts-countdown', 'Save the Date', 'Menuju Hari Bahagia', 150, 100),
      text('ts-countdown-text', { x: cx(700), y: 350, w: 700, h: 110 }, 'Menghitung hari hingga kami mengucap janji suci.', { ...muted, fontSize: 34 }, { animation: rise(300) }),
      widget({
        id: 'ts-countdown-widget',
        type: 'widget',
        x: 90,
        y: 490,
        width: 900,
        height: 260,
        widget: { kind: 'countdown', event: 'akad', finishedText: 'Hari bahagia telah tiba' },
        style: { surface: '$background', fontSize: 30 },
        animation: rise(400),
      }),
      text('ts-countdown-date', { x: cx(860), y: 800, w: 860 }, '{{events.akad.date}}', { ...body, fontSize: 38, lineHeight: 1.2 }, { animation: rise(500) }),
      orn('ts-countdown-sulur', 'sulur-tulip', { x: cx(400), y: 875, w: 400 }, { animation: soft(700) }),
    ], '$surface'),
    section('event', 'event', 3020, [
      ...heading('ts-event', 'Rangkaian Acara', 'Dengan Penuh Sukacita', 120, 90),
      ...eventCard('ts-akad', 'akad', 'Akad Nikah', 400),
      ...eventCard('ts-resepsi', 'resepsi', 'Resepsi', 1380),
      text('ts-map-label', { x: cx(860), y: 2300, w: 860 }, 'Lokasi Resepsi', { ...caps, fontSize: 32 }, { animation: rise(0) }),
      widget({
        id: 'ts-map',
        type: 'widget',
        x: 90,
        y: 2370,
        width: 900,
        height: 600,
        widget: { kind: 'map', event: 'resepsi', buttonText: 'Buka Google Maps' },
        animation: soft(200),
      }),
    ]),
    {
      ...section('dresscode', 'custom', 820, [
        orn('ts-dress-sudut', 'sudut-bunga-kanan', { x: 780, y: 0, w: 300 }, { animation: soft(0) }),
        orn('ts-dress-sudut-2', 'sudut-bunga-kanan', { x: 0, y: 520, w: 300 }, { rotation: 180, animation: soft(300) }),
        text('ts-dress-title', { x: cx(860), y: 120, w: 860 }, 'Dress Code', { ...script, fontSize: 100, lineHeight: 1.2 }, { animation: rise(0) }),
        text('ts-dress-text', { x: cx(760), y: 290, w: 760, h: 170 }, 'Kami mengundang Anda mengenakan busana bernuansa warna berikut agar hari bahagia kami terasa serasi.', { ...muted, fontSize: 34 }, { animation: rise(200) }),
        ...(['$primary', '$secondary', '$accent', '$muted'] as const).map((color, i) =>
          ellipse(`ts-dress-color-${i + 1}`, { x: 205 + i * 180, y: 520, w: 130, h: 130 }, {
            fill: color,
            stroke: { color: '$background', width: 6 },
            animation: anim('zoom-in', 1200, 300 + i * 150),
          }),
        ),
      ], '$surface'),
      name: 'Dress code',
    },
    section('story', 'story', 1700, [
      orn('ts-story-kupu', 'kupu-kupu-kiri', { x: 70, y: 380, w: 130 }, { rotation: -14, animation: anim('zoom-in', 1600, 600), parallax: -0.3 }),
      ...heading('ts-story', 'Perjalanan Cinta', 'Kisah Kasih Kami', 120),
      orn('ts-story-cincin', 'cincin', { x: cx(280), y: 340, w: 280 }, { animation: anim('zoom-in', 1400, 300) }),
      widget({
        id: 'ts-story-widget',
        type: 'widget',
        x: 140,
        y: 600,
        width: 800,
        height: 1000,
        widget: {
          kind: 'story',
          items: [
            { date: '2021', title: 'Awal Berjumpa', text: 'Kami dipertemukan dalam sebuah kegiatan sederhana. Obrolan singkat hari itu ternyata tak pernah benar-benar selesai.' },
            { date: '2025', title: 'Lamaran', text: 'Disaksikan kedua keluarga, kami memantapkan hati untuk melangkah bersama.' },
            { date: '2026', title: 'Hari Bahagia', text: 'Dengan restu orang tua, kami mengikat janji suci dalam pernikahan.' },
          ],
        },
        animation: rise(300),
      }),
    ]),
    section('gallery', 'gallery', 1480, [
      orn('ts-gallery-sudut', 'sudut-bunga-kiri', { x: 0, y: 0, w: 320 }, { animation: soft(0) }),
      orn('ts-gallery-sudut-2', 'sudut-bunga-kanan', { x: 760, y: 0, w: 320 }, { animation: soft(200) }),
      ...heading('ts-gallery', 'Galeri', 'Potret Bahagia', 120),
      widget({
        id: 'ts-gallery-widget',
        type: 'widget',
        x: 60,
        y: 360,
        width: 960,
        height: 1040,
        widget: { kind: 'gallery', images: [], layout: 'grid', columns: 2, gap: 16, radius: 24 },
        animation: soft(200),
      }),
    ], '$surface'),
    section('rsvp', 'rsvp', 1250, [
      orn('ts-rsvp-gunungan-l', 'gunungan', { x: -70, y: 320, w: 260 }, { opacity: 0.35, animation: anim('slide-right', 2000), parallax: 0.2 }),
      orn('ts-rsvp-gunungan-r', 'gunungan', { x: 890, y: 320, w: 260 }, { opacity: 0.35, animation: anim('slide-left', 2000), parallax: 0.2 }),
      ...heading('ts-rsvp', 'RSVP', 'Konfirmasi Kehadiran', 120, 90),
      text('ts-rsvp-text', { x: cx(760), y: 330, w: 760, h: 110 }, 'Mohon kesediaan Bapak/Ibu/Saudara/i untuk mengonfirmasi kehadiran.', { ...muted, fontSize: 32 }, { animation: rise(300) }),
      widget({
        id: 'ts-rsvp-widget',
        type: 'widget',
        x: 140,
        y: 470,
        width: 800,
        height: 720,
        widget: { kind: 'rsvp', allowMaybe: true, askPax: true },
        style: { surface: '$surface' },
        animation: rise(400),
      }),
    ]),
    section('wishes', 'wishes', 1880, [
      orn('ts-wishes-sudut', 'sudut-bunga-kiri', { x: 0, y: 0, w: 260 }, { animation: soft(0) }),
      orn('ts-wishes-sudut-2', 'sudut-bunga-kanan', { x: 820, y: 0, w: 260 }, { animation: soft(200) }),
      ...heading('ts-wishes', 'Ucapan & Doa', 'Untuk Kedua Mempelai', 120, 90),
      widget({
        id: 'ts-wishes-widget',
        type: 'widget',
        x: 60,
        y: 360,
        width: 960,
        height: 1460,
        widget: { kind: 'wishes', allowAudio: true, allowVideo: true, maxAudioSeconds: 60, maxVideoSeconds: 30 },
        style: { surface: '$background' },
        animation: soft(200),
      }),
    ], '$surface'),
    section('gift', 'gift', 1260, [
      orn('ts-gift-kupu', 'kupu-kupu-kiri', { x: 840, y: 90, w: 130 }, { rotation: 12, animation: anim('zoom-in', 1600, 600), parallax: -0.3 }),
      ...heading('ts-gift', 'Amplop Digital', 'Tanda Kasih', 120),
      text('ts-gift-text', { x: cx(780), y: 340, w: 780, h: 160 }, 'Kehadiran dan doa restu Anda adalah hadiah terindah bagi kami. Bila ingin memberikan tanda kasih, dapat melalui:', { ...muted, fontSize: 32 }, { animation: rise(300) }),
      widget({
        id: 'ts-gift-widget',
        type: 'widget',
        x: 90,
        y: 530,
        width: 900,
        height: 680,
        widget: { kind: 'gift', accounts: [], address: '' },
        style: { surface: '$surface' },
        animation: rise(400),
      }),
    ]),
    section('closing', 'closing', 1920, [
      orn('ts-closing-glow', 'pendar', { x: 140, y: 80, w: 800 }, { animation: soft(0) }),
      ...blossoms('ts-closing', 380, 0),
      orn('ts-closing-joglo', 'joglo', { x: cx(580), y: 220, w: 580 }, { animation: rise(200, 2200), parallax: 0.1 }),
      ...garden('ts-closing', 1920),
      text('ts-closing-title', { x: cx(860), y: 640, w: 860 }, 'Terima Kasih', { ...script, fontSize: 120, lineHeight: 1.2 }, { animation: rise(300) }),
      text('ts-closing-text', { x: cx(820), y: 830, w: 820, h: 230 }, 'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu kepada kami.', { ...body, fontSize: 34 }, { animation: rise(500) }),
      text('ts-closing-label', { x: cx(860), y: 1100, w: 860 }, 'Kami yang berbahagia', { ...caps, fontSize: 30 }, { animation: rise(700) }),
      text('ts-closing-names', { x: cx(960), y: 1160, w: 960 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...script, fontSize: 110 }, { animation: anim('letters', 1600, 800) }),
      text('ts-closing-family', { x: cx(760), y: 1320, w: 760 }, 'Keluarga {{couple.groom.father}}\n&\nKeluarga {{couple.bride.father}}', { ...muted, fontSize: 30, lineHeight: 1.45 }, { animation: rise(1000) }),
    ], '$background'),
  ],
};
