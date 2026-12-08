import type { DesignElementInput, WidgetElement } from '@wedding/design-schema';
import { anim, cx, orn, photo, rect, section, text } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Laras: classic damask. A damask crown on top, a lace border below and a faint damask pattern
 * behind everything (traced artwork by Galarodio, recoloured by the theme), Cinzel capitals and a
 * flowing script.
 */

const FONTS = { heading: 'Cinzel', body: 'Cormorant Garamond', script: 'Parisienne' };

const body = { fontFamily: '$body', color: '$text', lineHeight: 1.45 } as const;
const muted = { ...body, color: '$muted' } as const;
const caps = { fontFamily: '$heading', color: '$muted', letterSpacing: 8, textTransform: 'uppercase' } as const;
const script = { fontFamily: '$script', color: '$primary', lineHeight: 1 } as const;

const rise = (delay = 0, duration = 1600) => anim('slide-up', duration, delay);
const soft = (delay = 0, duration = 2000) => anim('fade', duration, delay);

type WidgetInput = Omit<WidgetElement, 'rotation' | 'opacity' | 'locked' | 'hidden' | 'style' | 'widget'> & {
  widget: Extract<DesignElementInput, { type: 'widget' }>['widget'];
  style?: Partial<WidgetElement['style']>;
};
const widget = (w: WidgetInput): DesignElementInput => w as DesignElementInput;

/** The faint damask pattern and fine stripes, scaled to cover a whole section. */
function backdrop(prefix: string, height: number): DesignElementInput[] {
  const w = Math.round((height * 600) / 800);
  const box = { x: Math.round((1080 - w) / 2), y: 0, w, h: height };
  return [
    orn(`${prefix}-latar`, 'damask-latar', box, { animation: soft(0, 2400) }),
    orn(`${prefix}-garis`, 'garis-miring', box, { opacity: 0.8 }),
  ];
}

function heading(prefix: string, label: string, title: string, top: number, size = 100): DesignElementInput[] {
  return [
    text(`${prefix}-label`, { x: cx(860), y: top, w: 860 }, label, { ...caps, fontSize: 32 }, { animation: rise(0) }),
    text(`${prefix}-title`, { x: cx(960), y: top + 60, w: 960 }, title, { ...script, fontSize: size, lineHeight: 1.25 }, { animation: rise(200) }),
  ];
}

function person(prefix: string, role: 'groom' | 'bride', top: number): DesignElementInput[] {
  return [
    rect(`${prefix}-frame`, { x: 324, y: top, w: 432, h: 592 }, { stroke: { color: '$accent', width: 3 }, radius: 216, animation: soft(0) }),
    photo(`${prefix}-photo`, { x: 340, y: top + 16, w: 400, h: 560 }, 200, { animation: anim('zoom-out', 1800, 100) }),
    orn(`${prefix}-damask`, 'damask-tunggal', { x: cx(150), y: top - 120, w: 150 }, { animation: anim('slide-down', 1600, 300), parallax: 0.15 }),
    orn(`${prefix}-sulur-l`, 'barok-sulur-kiri', { x: 70, y: top + 40, w: 170 }, { animation: anim('slide-right', 1800, 300), parallax: 0.1 }),
    orn(`${prefix}-sulur-r`, 'barok-sulur-kanan', { x: 840, y: top + 40, w: 170 }, { animation: anim('slide-left', 1800, 300), parallax: 0.1 }),
    text(`${prefix}-nick`, { x: cx(900), y: top + 640, w: 900 }, `{{couple.${role}.nickname}}`, { ...script, fontSize: 110 }, { animation: rise(100) }),
    text(`${prefix}-name`, { x: cx(940), y: top + 780, w: 940 }, `{{couple.${role}.name}}`, { ...caps, fontSize: 36, letterSpacing: 3, color: '$text', lineHeight: 1.3 }, { animation: rise(250) }),
    text(`${prefix}-parents`, { x: cx(860), y: top + 850, w: 860 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...muted, fontSize: 34 }, { animation: rise(400) }),
  ];
}

function eventCard(prefix: string, kind: 'akad' | 'resepsi', title: string, top: number): DesignElementInput[] {
  return [
    rect(`${prefix}-card`, { x: 110, y: top, w: 860, h: 820 }, { fill: '$surface', stroke: { color: '$accent', width: 2 }, radius: 24, animation: soft(0, 1600) }),
    rect(`${prefix}-card-inner`, { x: 130, y: top + 20, w: 820, h: 780 }, { stroke: { color: '$accent', width: 1 }, radius: 16 }),
    orn(`${prefix}-damask`, 'damask-tunggal', { x: cx(170), y: top - 90, w: 170 }, { animation: anim('zoom-in', 1400, 200) }),
    text(`${prefix}-title`, { x: cx(640), y: top + 150, w: 640 }, title, { ...script, fontSize: 96, lineHeight: 1.25 }, { animation: rise(200) }),
    text(`${prefix}-date`, { x: cx(640), y: top + 310, w: 640 }, `{{events.${kind}.date}}`, { ...caps, fontSize: 34, letterSpacing: 3, color: '$text', lineHeight: 1.3 }, { animation: rise(350) }),
    text(`${prefix}-time`, { x: cx(640), y: top + 380, w: 640 }, `{{events.${kind}.time}}`, { ...muted, fontSize: 36, lineHeight: 1.3 }, { animation: rise(450) }),
    orn(`${prefix}-barok`, 'barok-garis', { x: cx(320), y: top + 450, w: 320 }, { animation: anim('zoom-in', 1400, 500) }),
    text(`${prefix}-venue`, { x: cx(640), y: top + 535, w: 640 }, `{{events.${kind}.venue}}`, { ...caps, fontSize: 32, letterSpacing: 3, color: '$primary' }, { animation: rise(550) }),
    text(`${prefix}-address`, { x: cx(640), y: top + 610, w: 640, h: 150 }, `{{events.${kind}.address}}`, { ...muted, fontSize: 32 }, { animation: rise(650) }),
  ];
}

export const laras: TemplateDefinition = {
  id: 'laras',
  name: 'Laras',
  category: 'klasik',
  description: 'Damask klasik: mahkota damask, renda di kaki halaman, pola samar di latar, huruf Cinzel yang anggun.',
  tags: ['damask', 'klasik', 'elegan', 'vintage', 'renda', 'tosca', 'marun'],
  variants: [
    {
      id: 'tosca',
      name: 'Tosca',
      theme: {
        colors: { primary: '#F3E6AE', secondary: '#4E8268', accent: '#EFE1C6', background: '#5E9479', surface: '#6FA288', text: '#FFF9EE', muted: '#E8DFC8' },
        fonts: FONTS,
      },
    },
    {
      id: 'marun',
      name: 'Marun',
      theme: {
        colors: { primary: '#E9C77B', secondary: '#5A1B2C', accent: '#E9C77B', background: '#6B2235', surface: '#7C2D42', text: '#FBF1E3', muted: '#E5CDB8' },
        fonts: FONTS,
      },
    },
    {
      id: 'biru-malam',
      name: 'Biru Malam',
      theme: {
        colors: { primary: '#D9BC74', secondary: '#17223A', accent: '#D9BC74', background: '#1E2B47', surface: '#283859', text: '#F4EEDF', muted: '#C9C2AE' },
        fonts: FONTS,
      },
    },
    {
      id: 'gading',
      name: 'Gading',
      theme: {
        colors: { primary: '#8C6A2F', secondary: '#E5D6BB', accent: '#C8A867', background: '#F6EFE2', surface: '#FFFAF0', text: '#4B3A27', muted: '#8B7558' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      ...backdrop('ls-cover', 1920),
      orn('ls-cover-mahkota', 'damask-mahkota', { x: 0, y: 0, w: 1080 }, { animation: anim('slide-down', 2000, 200), parallax: 0.2 }),
      orn('ls-cover-renda', 'damask-renda', { x: 0, y: 1481, w: 1080 }, { animation: anim('slide-up', 2000, 300), parallax: -0.1 }),
      // The couple's photo hangs under the damask crown, the words below it.
      photo('ls-cover-photo', { x: 400, y: 540, w: 280, h: 360 }, 140, { animation: anim('zoom-out', 2000, 300), name: 'Foto sampul (ganti dari tab Media)' }),
      text('ls-cover-label', { x: cx(860), y: 920, w: 860 }, 'The Wedding of', { ...caps, fontSize: 30, letterSpacing: 10 }, { animation: rise(500) }),
      text('ls-cover-names', { x: cx(960), y: 980, w: 960 }, '{{couple.groom.nickname}}\n&\n{{couple.bride.nickname}}', { ...script, fontSize: 96 }, { animation: anim('letters', 1800, 700) }),
      text('ls-cover-date', { x: cx(860), y: 1335, w: 860 }, '{{events.akad.date}}', { ...caps, fontSize: 32, letterSpacing: 4, color: '$text', lineHeight: 1.3 }, { animation: rise(1100) }),
      text('ls-cover-guest', { x: cx(860), y: 1395, w: 860 }, 'Kepada Yth.\n{{guest.name}}', { ...body, fontSize: 34, lineHeight: 1.3 }, { animation: rise(1300) }),
      widget({ id: 'ls-music', type: 'widget', x: 930, y: 40, width: 110, height: 110, widget: { kind: 'music', autoplay: true, loop: true } }),
    ]),
    section('opening', 'opening', 1300, [
      ...backdrop('ls-opening', 1300),
      orn('ls-opening-damask', 'damask-tunggal', { x: cx(240), y: 110, w: 240 }, { animation: anim('zoom-in', 1600) }),
      text(
        'ls-opening-quote',
        { x: cx(820), y: 440, w: 820, h: 470 },
        'Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.',
        { ...body, fontSize: 42, fontStyle: 'italic', lineHeight: 1.5 },
        { animation: rise(200, 2000) },
      ),
      text('ls-opening-source', { x: cx(600), y: 950, w: 600 }, 'QS. Ar-Rum: 21', { ...caps, fontSize: 30, letterSpacing: 4, color: '$primary' }, { animation: rise(600) }),
      orn('ls-opening-damask-2', 'barok-pita', { x: cx(440), y: 1070, w: 440 }, { animation: soft(800) }),
    ], '$surface'),
    section('couple', 'couple', 2880, [
      ...backdrop('ls-couple', 2880),
      // 90 like the other long titles: at 100 it wrapped onto the intro below.
      ...heading('ls-couple', 'Mempelai', 'Dua Insan, Satu Ikatan', 110, 90),
      text('ls-couple-intro', { x: cx(760), y: 330, w: 760, h: 150 }, 'Dengan memohon rahmat Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan pernikahan putra-putri kami:', { ...muted, fontSize: 34 }, { animation: rise(300) }),
      ...person('ls-groom', 'groom', 640),
      text('ls-couple-and', { x: cx(300), y: 1620, w: 300 }, '&', { ...script, fontSize: 150, color: '$accent' }, { animation: anim('zoom-in', 1400), parallax: -0.2 }),
      ...person('ls-bride', 'bride', 1880),
    ]),
    section('countdown', 'countdown', 950, [
      orn('ls-countdown-garis', 'garis-miring', { x: -173, y: 0, w: 713, h: 950 }, { opacity: 0.8 }),
      orn('ls-countdown-garis-2', 'garis-miring', { x: 540, y: 0, w: 713, h: 950 }, { opacity: 0.8 }),
      ...heading('ls-countdown', 'Save the Date', 'Menuju Hari Bahagia', 110),
      widget({
        id: 'ls-countdown-widget',
        type: 'widget',
        x: 90,
        y: 420,
        width: 900,
        height: 260,
        widget: { kind: 'countdown', event: 'akad', finishedText: 'Hari bahagia telah tiba' },
        style: { surface: '$background', fontSize: 30 },
        animation: rise(300),
      }),
      text('ls-countdown-date', { x: cx(860), y: 740, w: 860 }, '{{events.akad.date}}', { ...caps, fontSize: 32, letterSpacing: 4, color: '$text' }, { animation: rise(500) }),
      orn('ls-countdown-barok', 'barok-renda', { x: cx(520), y: 810, w: 520 }, { animation: anim('slide-up', 1600, 600) }),
    ], '$surface'),
    section('event', 'event', 3000, [
      ...backdrop('ls-event', 3000),
      ...heading('ls-event', 'Rangkaian Acara', 'Dengan Penuh Sukacita', 110, 90),
      ...eventCard('ls-akad', 'akad', 'Akad Nikah', 440),
      ...eventCard('ls-resepsi', 'resepsi', 'Resepsi', 1400),
      text('ls-map-label', { x: cx(860), y: 2300, w: 860 }, 'Lokasi Resepsi', { ...caps, fontSize: 32 }, { animation: rise(0) }),
      widget({
        id: 'ls-map',
        type: 'widget',
        x: 90,
        y: 2370,
        width: 900,
        height: 600,
        widget: { kind: 'map', event: 'resepsi', buttonText: 'Buka Google Maps' },
        style: { surface: '$surface' },
        animation: soft(200),
      }),
    ]),
    section('story', 'story', 1650, [
      ...heading('ls-story', 'Perjalanan Cinta', 'Kisah Kami', 110),
      orn('ls-story-damask', 'damask-tunggal', { x: cx(130), y: 340, w: 130 }, { animation: anim('zoom-in', 1400, 200) }),
      widget({
        id: 'ls-story-widget',
        type: 'widget',
        x: 140,
        y: 560,
        width: 800,
        height: 1000,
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
    section('gallery', 'gallery', 1480, [
      ...backdrop('ls-gallery', 1480),
      ...heading('ls-gallery', 'Galeri', 'Potret Bahagia', 110),
      widget({
        id: 'ls-gallery-widget',
        type: 'widget',
        x: 60,
        y: 360,
        width: 960,
        height: 1040,
        widget: { kind: 'gallery', images: [], layout: 'grid', columns: 2, gap: 16, radius: 12 },
        animation: soft(200),
      }),
    ]),
    section('rsvp', 'rsvp', 1250, [
      ...heading('ls-rsvp', 'RSVP', 'Konfirmasi Kehadiran', 110, 90),
      text('ls-rsvp-text', { x: cx(760), y: 330, w: 760, h: 110 }, 'Mohon kesediaan Bapak/Ibu/Saudara/i untuk mengonfirmasi kehadiran.', { ...muted, fontSize: 34 }, { animation: rise(300) }),
      widget({
        id: 'ls-rsvp-widget',
        type: 'widget',
        x: 140,
        y: 470,
        width: 800,
        height: 720,
        widget: { kind: 'rsvp', allowMaybe: true, askPax: true },
        style: { surface: '$background' },
        animation: rise(400),
      }),
    ], '$surface'),
    section('wishes', 'wishes', 1880, [
      ...backdrop('ls-wishes', 1880),
      ...heading('ls-wishes', 'Ucapan & Doa', 'Untuk Kedua Mempelai', 110, 90),
      widget({
        id: 'ls-wishes-widget',
        type: 'widget',
        x: 60,
        y: 360,
        width: 960,
        height: 1460,
        widget: { kind: 'wishes', allowAudio: true, allowVideo: true, maxAudioSeconds: 60, maxVideoSeconds: 30 },
        style: { surface: '$surface' },
        animation: soft(200),
      }),
    ]),
    section('gift', 'gift', 1260, [
      ...heading('ls-gift', 'Amplop Digital', 'Tanda Kasih', 110),
      text('ls-gift-text', { x: cx(780), y: 340, w: 780, h: 160 }, 'Kehadiran dan doa restu Anda adalah hadiah terindah bagi kami. Bila ingin memberikan tanda kasih, dapat melalui:', { ...muted, fontSize: 34 }, { animation: rise(300) }),
      widget({
        id: 'ls-gift-widget',
        type: 'widget',
        x: 90,
        y: 530,
        width: 900,
        height: 680,
        widget: { kind: 'gift', accounts: [], address: '' },
        style: { surface: '$background' },
        animation: rise(400),
      }),
    ], '$surface'),
    section('closing', 'closing', 1920, [
      ...backdrop('ls-closing', 1920),
      orn('ls-closing-mahkota', 'damask-mahkota', { x: 0, y: 0, w: 1080 }, { animation: anim('slide-down', 2000), parallax: 0.2 }),
      orn('ls-closing-renda', 'damask-renda', { x: 0, y: 1481, w: 1080 }, { animation: anim('slide-up', 2000, 200), parallax: -0.1 }),
      text('ls-closing-title', { x: cx(860), y: 640, w: 860 }, 'Terima Kasih', { ...script, fontSize: 120, lineHeight: 1.25 }, { animation: rise(200) }),
      text('ls-closing-text', { x: cx(820), y: 830, w: 820, h: 230 }, 'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.', { ...body, fontSize: 38 }, { animation: rise(400) }),
      text('ls-closing-label', { x: cx(860), y: 1090, w: 860 }, 'Kami yang berbahagia', { ...caps, fontSize: 30 }, { animation: rise(600) }),
      text('ls-closing-names', { x: cx(960), y: 1150, w: 960 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...script, fontSize: 104 }, { animation: anim('letters', 1600, 700) }),
      text('ls-closing-family', { x: cx(760), y: 1300, w: 760 }, 'Keluarga {{couple.groom.father}} & Keluarga {{couple.bride.father}}', { ...muted, fontSize: 32 }, { animation: rise(900) }),
    ], '$background'),
  ],
};
