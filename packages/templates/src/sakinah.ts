import type { DesignElementInput, WidgetElement } from '@wedding/design-schema';
import { anim, cx, orn, photo, rect, section, text } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Sakinah: Islamic, sand and gold. A domed mosque at the foot of the cover, a mihrab arch around
 * the names and each photo, hanging lanterns, eight-pointed stars and a faint star lattice behind,
 * all drawn in code in the theme colours. Bismillah, QS. Ar-Rum 21 and the wedding du'a in Arabic
 * (Amiri) with their meaning.
 */

const FONTS = { heading: 'Fraunces', body: 'Jost', script: 'Great Vibes' };

const body = { fontFamily: '$body', color: '$text', lineHeight: 1.55, fontWeight: 300 } as const;
const muted = { ...body, color: '$muted' } as const;
const caps = { fontFamily: '$heading', color: '$muted', letterSpacing: 7, textTransform: 'uppercase' } as const;
const script = { fontFamily: '$script', color: '$primary', lineHeight: 1 } as const;
const arabic = { fontFamily: 'Amiri', color: '$primary', lineHeight: 1.9 } as const;

const rise = (delay = 0, duration = 1700) => anim('slide-up', duration, delay);
const soft = (delay = 0, duration = 2000) => anim('fade', duration, delay);

type WidgetInput = Omit<WidgetElement, 'rotation' | 'opacity' | 'locked' | 'hidden' | 'style' | 'widget'> & {
  widget: Extract<DesignElementInput, { type: 'widget' }>['widget'];
  style?: Partial<WidgetElement['style']>;
};
const widget = (w: WidgetInput): DesignElementInput => w as DesignElementInput;

const BISMILLAH = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';
const AR_RUM_21 = 'وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُمْ مِنْ أَنْفُسِكُمْ أَزْوَاجًا لِتَسْكُنُوا إِلَيْهَا وَجَعَلَ بَيْنَكُمْ مَوَدَّةً وَرَحْمَةً';
const DOA = 'بَارَكَ اللَّهُ لَكَ وَبَارَكَ عَلَيْكَ وَجَمَعَ بَيْنَكُمَا فِي خَيْرٍ';

/** The faint star lattice over a whole section (the pattern repeats, so cropping it is fine). */
function lattice(prefix: string, height: number): DesignElementInput {
  return { ...orn(`${prefix}-pola`, 'pola-bintang', { x: 0, y: 0, w: 1080, h: height }, { opacity: 0.12 }), fit: 'cover' } as DesignElementInput;
}

/** Lanterns hanging from the top corners. */
function lanterns(prefix: string, size = 110, delay = 300): DesignElementInput[] {
  return [
    orn(`${prefix}-lentera-l`, 'lentera', { x: 70, y: 0, w: size }, { animation: anim('slide-down', 1800, delay) }),
    orn(`${prefix}-lentera-r`, 'lentera', { x: 1010 - size, y: 0, w: size }, { animation: anim('slide-down', 1800, delay + 200) }),
  ];
}

/** Small caps label, script title and the star divider. */
function heading(prefix: string, label: string, title: string, top: number, size = 96): DesignElementInput[] {
  return [
    text(`${prefix}-label`, { x: cx(860), y: top, w: 860 }, label, { ...caps, fontSize: 30 }, { animation: rise(0) }),
    text(`${prefix}-title`, { x: cx(960), y: top + 60, w: 960 }, title, { ...script, fontSize: size, lineHeight: 1.25 }, { animation: rise(200) }),
    orn(`${prefix}-bintang`, 'pembatas-bintang', { x: cx(420), y: top + 90 + Math.round(size * 1.3), w: 420 }, { animation: anim('zoom-in', 1400, 400) }),
  ];
}

function person(prefix: string, role: 'groom' | 'bride', top: number): DesignElementInput[] {
  return [
    photo(`${prefix}-photo`, { x: 350, y: top + 150, w: 380, h: 540 }, 190, { animation: anim('zoom-out', 1800, 100) }),
    orn(`${prefix}-mihrab`, 'mihrab', { x: 300, y: top, w: 480 }, { animation: soft(0) }),
    text(`${prefix}-nick`, { x: cx(900), y: top + 770, w: 900 }, `{{couple.${role}.nickname}}`, { ...script, fontSize: 112 }, { animation: rise(100) }),
    text(`${prefix}-name`, { x: cx(940), y: top + 910, w: 940 }, `{{couple.${role}.name}}`, { ...caps, fontSize: 36, letterSpacing: 3, color: '$text', lineHeight: 1.3 }, { animation: rise(250) }),
    text(`${prefix}-parents`, { x: cx(860), y: top + 980, w: 860 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...muted, fontSize: 32 }, { animation: rise(400) }),
  ];
}

function eventCard(prefix: string, kind: 'akad' | 'resepsi', title: string, top: number): DesignElementInput[] {
  return [
    rect(`${prefix}-card`, { x: 110, y: top, w: 860, h: 820 }, { fill: '$surface', stroke: { color: '$accent', width: 2 }, radius: 28, animation: soft(0, 1600) }),
    orn(`${prefix}-bintang`, 'bintang', { x: cx(130), y: top - 65, w: 130 }, { animation: anim('zoom-in', 1400, 200) }),
    text(`${prefix}-title`, { x: cx(640), y: top + 140, w: 640 }, title, { ...script, fontSize: 96, lineHeight: 1.25 }, { animation: rise(200) }),
    text(`${prefix}-date`, { x: cx(640), y: top + 300, w: 640 }, `{{events.${kind}.date}}`, { ...caps, fontSize: 32, letterSpacing: 3, color: '$text', lineHeight: 1.3 }, { animation: rise(350) }),
    text(`${prefix}-time`, { x: cx(640), y: top + 370, w: 640 }, `{{events.${kind}.time}}`, { ...muted, fontSize: 34, lineHeight: 1.3 }, { animation: rise(450) }),
    orn(`${prefix}-pembatas`, 'pembatas-bintang', { x: cx(360), y: top + 455, w: 360 }, { animation: soft(500) }),
    text(`${prefix}-venue`, { x: cx(640), y: top + 540, w: 640 }, `{{events.${kind}.venue}}`, { ...caps, fontSize: 30, letterSpacing: 3, color: '$primary' }, { animation: rise(550) }),
    text(`${prefix}-address`, { x: cx(640), y: top + 610, w: 640, h: 150 }, `{{events.${kind}.address}}`, { ...muted, fontSize: 30 }, { animation: rise(650) }),
  ];
}

export const sakinah: TemplateDefinition = {
  id: 'sakinah',
  name: 'Sakinah',
  category: 'islami',
  description: 'Islami bernuansa pasir dan emas: masjid berkubah, lengkung mihrab, lentera, bintang delapan, ayat dan doa berbahasa Arab.',
  tags: ['islami', 'muslim', 'masjid', 'kubah', 'mihrab', 'lentera', 'arab', 'syari', 'elegan', 'krem'],
  variants: [
    {
      id: 'pasir',
      name: 'Pasir',
      theme: {
        colors: { primary: '#8A6A3B', secondary: '#7E8F6A', accent: '#C2A15B', background: '#F5EEE3', surface: '#FBF7F0', text: '#4A3B2A', muted: '#9A8670' },
        fonts: FONTS,
      },
    },
    {
      id: 'zaitun',
      name: 'Zaitun',
      theme: {
        colors: { primary: '#E5CF97', secondary: '#8FA27A', accent: '#D4B46A', background: '#23382F', surface: '#2C453A', text: '#F3EEE2', muted: '#C3BDA8' },
        fonts: FONTS,
      },
    },
    {
      id: 'malam',
      name: 'Malam',
      theme: {
        colors: { primary: '#E7D39C', secondary: '#7F98A8', accent: '#D6B66A', background: '#16233A', surface: '#1D2D48', text: '#EFEDE6', muted: '#B4B7BE' },
        fonts: FONTS,
      },
    },
    {
      id: 'mawar',
      name: 'Mawar',
      theme: {
        colors: { primary: '#8E5A5A', secondary: '#8D9B7E', accent: '#C49A6C', background: '#F6ECE9', surface: '#FCF7F5', text: '#4E3434', muted: '#9C7F7A' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      lattice('sk-cover', 1920),
      ...lanterns('sk-cover', 120),
      // A bigger mihrab holds the couple's photo in a rounded window under its point; the guest line
      // stays above the mihrab's base so it never touches it.
      orn('sk-cover-mihrab', 'mihrab', { x: cx(820), y: 170, w: 820 }, { animation: anim('zoom-out', 2200) }),
      photo('sk-cover-photo', { x: 400, y: 330, w: 280, h: 340 }, 140, { animation: anim('zoom-out', 2000, 300), name: 'Foto sampul (ganti dari tab Media)' }),
      text('sk-cover-label', { x: cx(600), y: 705, w: 600 }, 'The Wedding of', { ...caps, fontSize: 28, letterSpacing: 9 }, { animation: rise(500) }),
      text('sk-cover-names', { x: cx(620), y: 765, w: 620 }, '{{couple.groom.nickname}}\n&\n{{couple.bride.nickname}}', { ...script, fontSize: 100 }, { animation: anim('letters', 1800, 700) }),
      orn('sk-cover-bintang', 'pembatas-bintang', { x: cx(340), y: 1085, w: 340 }, { animation: anim('zoom-in', 1400, 1000) }),
      text('sk-cover-date', { x: cx(600), y: 1145, w: 600 }, '{{events.akad.date}}', { ...caps, fontSize: 30, letterSpacing: 3, color: '$text', lineHeight: 1.3 }, { animation: rise(1100) }),
      text('sk-cover-guest', { x: cx(600), y: 1200, w: 600 }, 'Kepada Yth.\n{{guest.name}}', { ...body, fontSize: 34, lineHeight: 1.35 }, { animation: rise(1300) }),
      orn('sk-cover-masjid', 'masjid', { x: cx(860), y: 1420, w: 860 }, { animation: anim('slide-up', 2200, 400), parallax: -0.08 }),
      widget({ id: 'sk-music', type: 'widget', x: 940, y: 1760, width: 110, height: 110, widget: { kind: 'music', autoplay: true, loop: true } }),
    ]),
    section('opening', 'opening', 1500, [
      orn('sk-opening-pita', 'pita-bintang', { x: 0, y: 40, w: 1080 }, { animation: soft(0) }),
      text('sk-opening-bismillah', { x: cx(900), y: 200, w: 900 }, BISMILLAH, { ...arabic, fontSize: 64 }, { animation: soft(200) }),
      orn('sk-opening-bulan', 'bulan-sabit', { x: cx(150), y: 340, w: 150 }, { animation: anim('zoom-in', 1600, 300) }),
      text('sk-opening-ayat', { x: cx(880), y: 520, w: 880, h: 330 }, AR_RUM_21, { ...arabic, fontSize: 50, color: '$text' }, { animation: rise(300, 2000) }),
      text(
        'sk-opening-arti',
        { x: cx(820), y: 870, w: 820, h: 360 },
        '“Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.”',
        { ...body, fontSize: 36, fontStyle: 'italic' },
        { animation: rise(500, 2000) },
      ),
      text('sk-opening-source', { x: cx(600), y: 1250, w: 600 }, 'QS. Ar-Rum: 21', { ...caps, fontSize: 28, letterSpacing: 4, color: '$primary' }, { animation: rise(700) }),
      orn('sk-opening-pita-2', 'pita-bintang', { x: 0, y: 1380, w: 1080 }, { animation: soft(300) }),
    ], '$surface'),
    section('couple', 'couple', 3000, [
      lattice('sk-couple', 3000),
      text('sk-couple-salam', { x: cx(900), y: 120, w: 900 }, 'Assalamu’alaikum Warahmatullahi Wabarakatuh', { ...caps, fontSize: 30, letterSpacing: 3, color: '$primary', lineHeight: 1.4 }, { animation: rise(0) }),
      text('sk-couple-intro', { x: cx(800), y: 250, w: 800, h: 160 }, 'Dengan memohon rahmat dan ridho Allah SWT, kami bermaksud menyelenggarakan pernikahan putra-putri kami:', { ...muted, fontSize: 34 }, { animation: rise(200) }),
      orn('sk-couple-bintang', 'pembatas-bintang', { x: cx(420), y: 430, w: 420 }, { animation: anim('zoom-in', 1400, 300) }),
      ...person('sk-groom', 'groom', 560),
      text('sk-couple-and', { x: cx(300), y: 1680, w: 300 }, '&', { ...script, fontSize: 150, color: '$accent' }, { animation: anim('zoom-in', 1400), parallax: -0.2 }),
      ...person('sk-bride', 'bride', 1870),
    ]),
    section('countdown', 'countdown', 1100, [
      ...lanterns('sk-countdown', 90, 0),
      ...heading('sk-countdown', 'Save the Date', 'Menuju Hari Bahagia', 150, 86),
      widget({
        id: 'sk-countdown-widget',
        type: 'widget',
        x: 90,
        y: 530,
        width: 900,
        height: 330,
        widget: { kind: 'countdown', event: 'akad', finishedText: 'Hari bahagia telah tiba', calendarButton: true, calendarText: 'Tambah ke Kalender' },
        style: { surface: '$background', fontSize: 30 },
        animation: rise(300),
      }),
      text('sk-countdown-date', { x: cx(860), y: 910, w: 860 }, '{{events.akad.date}}', { ...caps, fontSize: 30, letterSpacing: 4, color: '$text' }, { animation: rise(500) }),
    ], '$surface'),
    section('event', 'event', 3060, [
      ...heading('sk-event', 'Rangkaian Acara', 'Insya Allah Akan Dilaksanakan', 110, 72),
      ...eventCard('sk-akad', 'akad', 'Akad Nikah', 540),
      ...eventCard('sk-resepsi', 'resepsi', 'Resepsi', 1500),
      text('sk-map-label', { x: cx(860), y: 2420, w: 860 }, 'Lokasi Resepsi', { ...caps, fontSize: 30 }, { animation: rise(0) }),
      widget({
        id: 'sk-map',
        type: 'widget',
        x: 90,
        y: 2480,
        width: 900,
        height: 520,
        widget: { kind: 'map', event: 'resepsi', buttonText: 'Buka Google Maps' },
        style: { surface: '$surface' },
        animation: soft(200),
      }),
    ]),
    section('story', 'story', 1700, [
      ...heading('sk-story', 'Perjalanan Cinta', 'Kisah Kami', 110),
      widget({
        id: 'sk-story-widget',
        type: 'widget',
        x: 140,
        y: 560,
        width: 800,
        height: 1060,
        widget: {
          kind: 'story',
          items: [
            { date: '2021', title: 'Pertemuan', text: 'Allah mempertemukan kami dalam sebuah perkenalan sederhana yang perlahan tumbuh menjadi persahabatan.' },
            { date: '2025', title: 'Khitbah', text: 'Di hadapan kedua keluarga, kami memantapkan niat untuk melangkah bersama.' },
            { date: '2026', title: 'Akad', text: 'Dengan restu orang tua, kami mengikat janji suci untuk menyempurnakan separuh agama.' },
          ],
        },
        style: { surface: '$background' },
        animation: rise(300),
      }),
    ], '$surface'),
    section('gallery', 'gallery', 1540, [
      ...heading('sk-gallery', 'Galeri', 'Potret Bahagia', 110),
      widget({
        id: 'sk-gallery-widget',
        type: 'widget',
        x: 60,
        y: 480,
        width: 960,
        height: 1000,
        widget: { kind: 'gallery', images: [], layout: 'grid', columns: 2, gap: 16, radius: 16 },
        animation: soft(200),
      }),
    ]),
    section('rsvp', 'rsvp', 1340, [
      ...heading('sk-rsvp', 'RSVP', 'Konfirmasi Kehadiran', 110, 88),
      text('sk-rsvp-text', { x: cx(760), y: 470, w: 760, h: 110 }, 'Mohon kesediaan Bapak/Ibu/Saudara/i untuk mengonfirmasi kehadiran.', { ...muted, fontSize: 32 }, { animation: rise(300) }),
      widget({
        id: 'sk-rsvp-widget',
        type: 'widget',
        x: 140,
        y: 600,
        width: 800,
        height: 700,
        widget: { kind: 'rsvp', allowMaybe: true, askPax: true, whatsapp: '' },
        style: { surface: '$background' },
        animation: rise(400),
      }),
    ], '$surface'),
    section('doa', 'custom', 1120, [
      lattice('sk-doa', 1120),
      ...heading('sk-doa', 'Doa untuk Pengantin', 'Barakallahu Lakuma', 110, 86),
      text('sk-doa-arab', { x: cx(900), y: 480, w: 900, h: 220 }, DOA, { ...arabic, fontSize: 52, color: '$text' }, { animation: rise(300, 2000) }),
      text(
        'sk-doa-arti',
        { x: cx(820), y: 720, w: 820, h: 230 },
        '“Semoga Allah memberkahimu dalam suka dan duka, serta mengumpulkan kalian berdua dalam kebaikan.”',
        { ...body, fontSize: 34, fontStyle: 'italic' },
        { animation: rise(500) },
      ),
      text('sk-doa-source', { x: cx(600), y: 970, w: 600 }, 'HR. Abu Dawud', { ...caps, fontSize: 26, letterSpacing: 4, color: '$primary' }, { animation: rise(700) }),
    ]),
    section('wishes', 'wishes', 1900, [
      ...heading('sk-wishes', 'Ucapan & Doa', 'Untuk Kedua Mempelai', 110, 88),
      widget({
        id: 'sk-wishes-widget',
        type: 'widget',
        x: 60,
        y: 470,
        width: 960,
        height: 1380,
        widget: { kind: 'wishes', allowAudio: true, allowVideo: true, maxAudioSeconds: 60, maxVideoSeconds: 30 },
        style: { surface: '$surface' },
        animation: soft(200),
      }),
    ], '$surface'),
    section('gift', 'gift', 1320, [
      ...heading('sk-gift', 'Amplop Digital', 'Tanda Kasih', 110),
      text('sk-gift-text', { x: cx(780), y: 480, w: 780, h: 160 }, 'Doa restu Anda adalah karunia terindah bagi kami. Bila ingin memberikan tanda kasih, dapat melalui:', { ...muted, fontSize: 32 }, { animation: rise(300) }),
      widget({
        id: 'sk-gift-widget',
        type: 'widget',
        x: 90,
        y: 650,
        width: 900,
        height: 630,
        widget: { kind: 'gift', accounts: [], address: '' },
        style: { surface: '$surface' },
        animation: rise(400),
      }),
    ]),
    section('closing', 'closing', 1920, [
      lattice('sk-closing', 1920),
      ...lanterns('sk-closing', 120),
      orn('sk-closing-mihrab', 'mihrab', { x: cx(760), y: 180, w: 760 }, { animation: anim('zoom-out', 2200) }),
      text('sk-closing-title', { x: cx(600), y: 440, w: 600 }, 'Terima Kasih', { ...script, fontSize: 110, lineHeight: 1.25 }, { animation: rise(200) }),
      text('sk-closing-text', { x: cx(580), y: 620, w: 580, h: 300 }, 'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.', { ...body, fontSize: 34 }, { animation: rise(400) }),
      text('sk-closing-salam', { x: cx(580), y: 940, w: 580 }, 'Wassalamu’alaikum Warahmatullahi Wabarakatuh', { ...caps, fontSize: 24, letterSpacing: 2, color: '$primary', lineHeight: 1.4 }, { animation: rise(600) }),
      text('sk-closing-label', { x: cx(580), y: 1040, w: 580 }, 'Kami yang berbahagia', { ...caps, fontSize: 26 }, { animation: rise(700) }),
      text('sk-closing-names', { x: cx(620), y: 1085, w: 620 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...script, fontSize: 92 }, { animation: anim('letters', 1600, 800) }),
      text('sk-closing-family', { x: cx(580), y: 1200, w: 580 }, 'Keluarga {{couple.groom.father}} & Keluarga {{couple.bride.father}}', { ...muted, fontSize: 28 }, { animation: rise(900) }),
      orn('sk-closing-siluet', 'siluet-masjid', { x: 0, y: 1660, w: 1080 }, { opacity: 0.35, animation: anim('slide-up', 2000, 300) }),
    ], '$background'),
  ],
};
