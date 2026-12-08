import type { DesignElementInput, WidgetElement } from '@wedding/design-schema';
import { anim, cx, orn, photo, rect, section, text } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Inai: henna (mehndi) lace. Henna corners framing the page and every photo, a lotus border at the
 * foot of the page and a henna bouquet over each event card (traced artwork, recoloured by the
 * theme). Cormorant capitals, a flowing script, slow fade-and-rise.
 */

const FONTS = { heading: 'Cormorant Garamond', body: 'Lora', script: 'Great Vibes' };

const body = { fontFamily: '$body', color: '$text', lineHeight: 1.5 } as const;
const muted = { ...body, color: '$muted' } as const;
const caps = { fontFamily: '$heading', color: '$muted', letterSpacing: 8, textTransform: 'uppercase', fontWeight: 600 } as const;
const script = { fontFamily: '$script', color: '$primary', lineHeight: 1 } as const;

const rise = (delay = 0, duration = 1700) => anim('slide-up', duration, delay);
const soft = (delay = 0, duration = 2000) => anim('fade', duration, delay);

type WidgetInput = Omit<WidgetElement, 'rotation' | 'opacity' | 'locked' | 'hidden' | 'style' | 'widget'> & {
  widget: Extract<DesignElementInput, { type: 'widget' }>['widget'];
  style?: Partial<WidgetElement['style']>;
};
const widget = (w: WidgetInput): DesignElementInput => w as DesignElementInput;

/** Henna corners at the top of a section (and, flipped, at the bottom when `bottom` is set). */
function corners(prefix: string, width: number, bottom?: number): DesignElementInput[] {
  const h = Math.round((width * 574) / 600);
  const top = [
    orn(`${prefix}-sudut-l`, 'inai-sudut-kiri', { x: 0, y: 0, w: width }, { animation: anim('slide-right', 2000, 100), parallax: 0.15 }),
    orn(`${prefix}-sudut-r`, 'inai-sudut-kanan', { x: 1080 - width, y: 0, w: width }, { animation: anim('slide-left', 2000, 100), parallax: 0.15 }),
  ];
  if (bottom === undefined) return top;
  return [
    ...top,
    orn(`${prefix}-sudut-bl`, 'inai-sudut-kanan', { x: 0, y: bottom - h, w: width }, { rotation: 180, animation: anim('slide-right', 2000, 300), parallax: -0.1 }),
    orn(`${prefix}-sudut-br`, 'inai-sudut-kiri', { x: 1080 - width, y: bottom - h, w: width }, { rotation: 180, animation: anim('slide-left', 2000, 300), parallax: -0.1 }),
  ];
}

/** Label, script title and a small lotus under it. */
function heading(prefix: string, label: string, title: string, top: number, size = 96): DesignElementInput[] {
  return [
    text(`${prefix}-label`, { x: cx(860), y: top, w: 860 }, label, { ...caps, fontSize: 32 }, { animation: rise(0) }),
    text(`${prefix}-title`, { x: cx(960), y: top + 60, w: 960 }, title, { ...script, fontSize: size, lineHeight: 1.25 }, { animation: rise(200) }),
    orn(`${prefix}-teratai`, 'inai-teratai', { x: cx(300), y: top + 80 + Math.round(size * 1.3), w: 300 }, { animation: soft(400) }),
  ];
}

function person(prefix: string, role: 'groom' | 'bride', top: number): DesignElementInput[] {
  return [
    rect(`${prefix}-frame`, { x: 320, y: top, w: 440, h: 600 }, { stroke: { color: '$accent', width: 3 }, radius: 220, animation: soft(0) }),
    photo(`${prefix}-photo`, { x: 340, y: top + 20, w: 400, h: 560 }, 200, { animation: anim('zoom-out', 1800, 100) }),
    orn(`${prefix}-sudut-l`, 'inai-sudut-kiri', { x: 230, y: top - 40, w: 230 }, { animation: anim('slide-right', 1600, 300) }),
    orn(`${prefix}-sudut-r`, 'inai-sudut-kiri', { x: 620, y: top + 420, w: 230 }, { rotation: 180, animation: anim('slide-left', 1600, 300) }),
    text(`${prefix}-nick`, { x: cx(900), y: top + 660, w: 900 }, `{{couple.${role}.nickname}}`, { ...script, fontSize: 110 }, { animation: rise(100) }),
    text(`${prefix}-name`, { x: cx(940), y: top + 800, w: 940 }, `{{couple.${role}.name}}`, { ...caps, fontSize: 38, letterSpacing: 3, color: '$text', lineHeight: 1.3 }, { animation: rise(250) }),
    text(`${prefix}-parents`, { x: cx(860), y: top + 870, w: 860 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...muted, fontSize: 32 }, { animation: rise(400) }),
  ];
}

function eventCard(prefix: string, kind: 'akad' | 'resepsi', title: string, top: number): DesignElementInput[] {
  return [
    rect(`${prefix}-card`, { x: 110, y: top, w: 860, h: 820 }, { fill: '$surface', stroke: { color: '$accent', width: 2 }, radius: 40, animation: soft(0, 1600) }),
    orn(`${prefix}-buket`, 'inai-buket', { x: cx(190), y: top - 110, w: 190 }, { animation: anim('zoom-in', 1400, 200) }),
    text(`${prefix}-title`, { x: cx(640), y: top + 140, w: 640 }, title, { ...script, fontSize: 96, lineHeight: 1.25 }, { animation: rise(200) }),
    text(`${prefix}-date`, { x: cx(640), y: top + 300, w: 640 }, `{{events.${kind}.date}}`, { ...caps, fontSize: 36, letterSpacing: 3, color: '$text', lineHeight: 1.3 }, { animation: rise(350) }),
    text(`${prefix}-time`, { x: cx(640), y: top + 370, w: 640 }, `{{events.${kind}.time}}`, { ...muted, fontSize: 34, lineHeight: 1.3 }, { animation: rise(450) }),
    orn(`${prefix}-teratai`, 'inai-teratai', { x: cx(260), y: top + 440, w: 260 }, { animation: soft(500) }),
    text(`${prefix}-venue`, { x: cx(640), y: top + 560, w: 640 }, `{{events.${kind}.venue}}`, { ...caps, fontSize: 32, letterSpacing: 3, color: '$primary' }, { animation: rise(550) }),
    text(`${prefix}-address`, { x: cx(640), y: top + 630, w: 640, h: 150 }, `{{events.${kind}.address}}`, { ...muted, fontSize: 30 }, { animation: rise(650) }),
  ];
}

export const inai: TemplateDefinition = {
  id: 'inai',
  name: 'Inai',
  category: 'etnik',
  description: 'Renda inai (henna): sudut-sudut mehndi membingkai halaman dan foto, teratai di kaki halaman, huruf sambung yang lembut.',
  tags: ['henna', 'inai', 'mehndi', 'etnik', 'melayu', 'india', 'elegan', 'cokelat'],
  variants: [
    {
      id: 'inai',
      name: 'Inai',
      theme: {
        colors: { primary: '#6B3A1E', secondary: '#E9D9BF', accent: '#7A4A22', background: '#F8F1E4', surface: '#FFF9EF', text: '#3E2A1A', muted: '#8A6E55' },
        fonts: FONTS,
      },
    },
    {
      id: 'terakota',
      name: 'Terakota',
      theme: {
        colors: { primary: '#8E3A20', secondary: '#EBCFB8', accent: '#A8462A', background: '#F5E6D6', surface: '#FBF1E6', text: '#4A2A1C', muted: '#8C6A58' },
        fonts: FONTS,
      },
    },
    {
      id: 'marun-emas',
      name: 'Marun Emas',
      theme: {
        colors: { primary: '#E8C982', secondary: '#4A1520', accent: '#D9B26A', background: '#5B1A24', surface: '#6A2230', text: '#FBEFE0', muted: '#E2C9AE' },
        fonts: FONTS,
      },
    },
    {
      id: 'zamrud',
      name: 'Zamrud',
      theme: {
        colors: { primary: '#EBD39A', secondary: '#183B31', accent: '#D8B66E', background: '#1F4A3D', surface: '#275647', text: '#F6EEDC', muted: '#CFC3A4' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      ...corners('in-cover', 440),
      orn('in-cover-buket', 'inai-buket', { x: cx(760), y: 640, w: 760 }, { opacity: 0.1, animation: soft(200, 2600) }),
      photo('in-cover-photo', { x: 390, y: 340, w: 300, h: 400 }, 150, { animation: anim('zoom-out', 2000, 300), name: 'Foto sampul (ganti dari tab Media)' }),
      text('in-cover-label', { x: cx(860), y: 785, w: 860 }, 'The Wedding of', { ...caps, fontSize: 32, letterSpacing: 10 }, { animation: rise(500) }),
      text('in-cover-names', { x: cx(960), y: 850, w: 960 }, '{{couple.groom.nickname}}\n&\n{{couple.bride.nickname}}', { ...script, fontSize: 112 }, { animation: anim('letters', 1800, 700) }),
      text('in-cover-date', { x: cx(860), y: 1250, w: 860 }, '{{events.akad.date}}', { ...caps, fontSize: 34, letterSpacing: 4, color: '$text', lineHeight: 1.3 }, { animation: rise(1100) }),
      text('in-cover-guest', { x: cx(860), y: 1325, w: 860 }, 'Kepada Yth.\n{{guest.name}}', { ...body, fontSize: 36, lineHeight: 1.3 }, { animation: rise(1300) }),
      orn('in-cover-teratai', 'inai-teratai', { x: cx(1000), y: 1440, w: 1000 }, { animation: anim('slide-up', 2000, 300), parallax: -0.1 }),
      widget({ id: 'in-music', type: 'widget', x: 930, y: 40, width: 110, height: 110, widget: { kind: 'music', autoplay: true, loop: true } }),
    ]),
    section('opening', 'opening', 1300, [
      orn('in-opening-buket', 'inai-buket', { x: cx(250), y: 100, w: 250 }, { animation: anim('zoom-in', 1600) }),
      text(
        'in-opening-quote',
        { x: cx(820), y: 440, w: 820, h: 470 },
        'Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.',
        { ...body, fontSize: 40, fontStyle: 'italic', lineHeight: 1.55 },
        { animation: rise(200, 2000) },
      ),
      text('in-opening-source', { x: cx(600), y: 950, w: 600 }, 'QS. Ar-Rum: 21', { ...caps, fontSize: 30, letterSpacing: 4, color: '$primary' }, { animation: rise(600) }),
      orn('in-opening-teratai', 'inai-teratai', { x: cx(440), y: 1060, w: 440 }, { opacity: 0.9, animation: soft(800) }),
    ], '$surface'),
    section('couple', 'couple', 2920, [
      ...heading('in-couple', 'Mempelai', 'Dua Hati, Satu Janji', 110),
      text('in-couple-intro', { x: cx(760), y: 480, w: 760, h: 150 }, 'Dengan memohon rahmat Tuhan Yang Maha Esa, kami bermaksud menyelenggarakan pernikahan putra-putri kami:', { ...muted, fontSize: 32 }, { animation: rise(300) }),
      ...person('in-groom', 'groom', 740),
      text('in-couple-and', { x: cx(300), y: 1720, w: 300 }, '&', { ...script, fontSize: 150, color: '$accent' }, { animation: anim('zoom-in', 1400), parallax: -0.2 }),
      ...person('in-bride', 'bride', 1940),
    ]),
    section('countdown', 'countdown', 1000, [
      orn('in-countdown-mahkota', 'inai-teratai', { x: cx(700), y: 0, w: 700 }, { rotation: 180, animation: anim('slide-down', 2000), parallax: 0.15 }),
      ...heading('in-countdown', 'Save the Date', 'Menuju Hari Bahagia', 330, 84),
      widget({
        id: 'in-countdown-widget',
        type: 'widget',
        x: 90,
        y: 680,
        width: 900,
        height: 240,
        widget: { kind: 'countdown', event: 'akad', finishedText: 'Hari bahagia telah tiba' },
        style: { surface: '$background', fontSize: 30 },
        animation: rise(300),
      }),
    ], '$surface'),
    section('event', 'event', 3000, [
      ...corners('in-event', 220),
      ...heading('in-event', 'Rangkaian Acara', 'Dengan Penuh Sukacita', 170, 88),
      ...eventCard('in-akad', 'akad', 'Akad Nikah', 620),
      ...eventCard('in-resepsi', 'resepsi', 'Resepsi', 1580),
      text('in-map-label', { x: cx(860), y: 2470, w: 860 }, 'Lokasi Resepsi', { ...caps, fontSize: 32 }, { animation: rise(0) }),
      widget({
        id: 'in-map',
        type: 'widget',
        x: 90,
        y: 2530,
        width: 900,
        height: 440,
        widget: { kind: 'map', event: 'resepsi', buttonText: 'Buka Google Maps' },
        style: { surface: '$surface' },
        animation: soft(200),
      }),
    ]),
    section('story', 'story', 1700, [
      ...heading('in-story', 'Perjalanan Cinta', 'Kisah Kami', 110),
      widget({
        id: 'in-story-widget',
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
      ...heading('in-gallery', 'Galeri', 'Potret Bahagia', 110),
      widget({
        id: 'in-gallery-widget',
        type: 'widget',
        x: 60,
        y: 460,
        width: 960,
        height: 1020,
        widget: { kind: 'gallery', images: [], layout: 'grid', columns: 2, gap: 16, radius: 16 },
        animation: soft(200),
      }),
    ]),
    section('rsvp', 'rsvp', 1300, [
      ...heading('in-rsvp', 'RSVP', 'Konfirmasi Kehadiran', 110, 88),
      text('in-rsvp-text', { x: cx(760), y: 470, w: 760, h: 110 }, 'Mohon kesediaan Bapak/Ibu/Saudara/i untuk mengonfirmasi kehadiran.', { ...muted, fontSize: 32 }, { animation: rise(300) }),
      widget({
        id: 'in-rsvp-widget',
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
      ...heading('in-wishes', 'Ucapan & Doa', 'Untuk Kedua Mempelai', 110, 88),
      widget({
        id: 'in-wishes-widget',
        type: 'widget',
        x: 60,
        y: 480,
        width: 960,
        height: 1380,
        widget: { kind: 'wishes', allowAudio: true, allowVideo: true, maxAudioSeconds: 60, maxVideoSeconds: 30 },
        style: { surface: '$surface' },
        animation: soft(200),
      }),
    ]),
    section('gift', 'gift', 1320, [
      ...heading('in-gift', 'Amplop Digital', 'Tanda Kasih', 110),
      text('in-gift-text', { x: cx(780), y: 470, w: 780, h: 160 }, 'Kehadiran dan doa restu Anda adalah hadiah terindah bagi kami. Bila ingin memberikan tanda kasih, dapat melalui:', { ...muted, fontSize: 32 }, { animation: rise(300) }),
      widget({
        id: 'in-gift-widget',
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
      ...corners('in-closing', 440),
      orn('in-closing-diagonal', 'inai-diagonal', { x: cx(820), y: 520, w: 820 }, { opacity: 0.08, animation: soft(200, 2600) }),
      text('in-closing-title', { x: cx(860), y: 600, w: 860 }, 'Terima Kasih', { ...script, fontSize: 120, lineHeight: 1.25 }, { animation: rise(200) }),
      text('in-closing-text', { x: cx(820), y: 790, w: 820, h: 230 }, 'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.', { ...body, fontSize: 36 }, { animation: rise(400) }),
      text('in-closing-label', { x: cx(860), y: 1050, w: 860 }, 'Kami yang berbahagia', { ...caps, fontSize: 30 }, { animation: rise(600) }),
      text('in-closing-names', { x: cx(960), y: 1110, w: 960 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...script, fontSize: 104 }, { animation: anim('letters', 1600, 700) }),
      text('in-closing-family', { x: cx(760), y: 1260, w: 760 }, 'Keluarga {{couple.groom.father}} & Keluarga {{couple.bride.father}}', { ...muted, fontSize: 30 }, { animation: rise(900) }),
      orn('in-closing-teratai', 'inai-teratai', { x: cx(1000), y: 1440, w: 1000 }, { animation: anim('slide-up', 2000, 300), parallax: -0.1 }),
    ], '$background'),
  ],
};
