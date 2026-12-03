import { anim, line, rect, section, text, W } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Huruf: modern typography. Oversized stacked names, a giant italic ampersand drifting against
 * the scroll, vertical labels and letter-by-letter reveals.
 */

const FONTS = { heading: 'Syne', body: 'Inter', script: 'Fraunces' };

const display = { fontFamily: '$heading', fontWeight: 800, color: '$text', lineHeight: 0.85, textTransform: 'uppercase', textAlign: 'left' } as const;
const sans = { fontFamily: '$body', color: '$text', lineHeight: 1.45, textAlign: 'left' } as const;
const italic = { fontFamily: '$script', fontStyle: 'italic', color: '$primary', lineHeight: 1 } as const;
const label = { ...sans, fontSize: 26, fontWeight: 600, letterSpacing: 12, textTransform: 'uppercase', color: '$muted' } as const;

function eventBlock(prefix: string, kind: 'akad' | 'resepsi', title: string, top: number) {
  return [
    text(`${prefix}-title`, { x: 60, y: top, w: 960 }, title, { ...display, fontSize: 170, color: '$primary' }, { animation: anim('letters', 900) }),
    line(`${prefix}-rule`, { x: 60, y: top + 200, w: 960 }, '$text', 3),
    text(`${prefix}-date`, { x: 60, y: top + 240, w: 600 }, `{{events.${kind}.date}}`, { ...sans, fontSize: 40, fontWeight: 700 }, { animation: anim('slide-up', 800, 150) }),
    text(`${prefix}-time`, { x: 60, y: top + 310, w: 600 }, `{{events.${kind}.time}}`, { ...sans, fontSize: 34 }, { animation: anim('slide-up', 800, 250) }),
    text(`${prefix}-venue`, { x: 60, y: top + 400, w: 960 }, `{{events.${kind}.venue}}`, { ...italic, fontSize: 56, color: '$text' }, { animation: anim('slide-up', 800, 350) }),
    text(`${prefix}-address`, { x: 60, y: top + 490, w: 800 }, `{{events.${kind}.address}}`, { ...sans, fontSize: 30, color: '$muted' }, { animation: anim('fade', 800, 450) }),
  ];
}

function person(prefix: string, role: 'groom' | 'bride', no: string, top: number, align: 'left' | 'right') {
  return [
    text(`${prefix}-no`, { x: 60, y: top, w: 960 }, `(${no})`, { ...italic, fontSize: 64, textAlign: align }, { animation: anim('fade', 700) }),
    text(`${prefix}-nick`, { x: 60, y: top + 90, w: 960 }, `{{couple.${role}.nickname}}`, { ...display, fontSize: 170, textAlign: align }, { animation: anim('letters', 900, 100) }),
    text(`${prefix}-name`, { x: 60, y: top + 280, w: 960 }, `{{couple.${role}.name}}`, { ...sans, fontSize: 40, fontWeight: 700, textAlign: align }, { animation: anim('slide-up', 800, 300) }),
    text(`${prefix}-parents`, { x: 60, y: top + 350, w: 960 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...sans, fontSize: 30, color: '$muted', textAlign: align }, { animation: anim('fade', 800, 400) }),
  ];
}

export const tipografi: TemplateDefinition = {
  id: 'huruf',
  name: 'Huruf',
  category: 'tipografi',
  description: 'Nama raksasa yang ditumpuk, ampersand miring, dan huruf yang muncul satu per satu.',
  tags: ['tipografi', 'modern', 'editorial', 'berani', 'animasi'],
  variants: [
    {
      id: 'malam',
      name: 'Malam Neon',
      theme: {
        colors: { primary: '#D7FF3A', secondary: '#2A2D45', accent: '#FF5C8A', background: '#0E0F1A', surface: '#191B2B', text: '#F4F1EA', muted: '#9A98A6' },
        fonts: FONTS,
      },
    },
    {
      id: 'terakota',
      name: 'Terakota',
      theme: {
        colors: { primary: '#C2532D', secondary: '#E8D5C4', accent: '#2A1B14', background: '#F4E9DF', surface: '#FFF8F1', text: '#2A1B14', muted: '#8A6E60' },
        fonts: FONTS,
      },
    },
    {
      id: 'lavender',
      name: 'Lavender',
      theme: {
        colors: { primary: '#5B3FD9', secondary: '#DCD5F2', accent: '#FF7A59', background: '#EEEAF7', surface: '#FFFFFF', text: '#1E1A2E', muted: '#6F6886' },
        fonts: FONTS,
      },
    },
    {
      id: 'mint',
      name: 'Hijau Mint',
      theme: {
        colors: { primary: '#0F7A5C', secondary: '#D3EDE3', accent: '#FF6B4A', background: '#EAF6F1', surface: '#FFFFFF', text: '#11261F', muted: '#5E786D' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      text('cover-amp', { x: 340, y: 380, w: 700, h: 760 }, '&', { ...italic, fontSize: 760, textAlign: 'center', color: '$primary' }, { opacity: 0.9, parallax: -0.35, animation: anim('zoom-out', 1400) }),
      text('cover-label', { x: 60, y: 120, w: 700 }, 'Save the date', label, { animation: anim('fade', 800) }),
      text('cover-groom', { x: 60, y: 300, w: 960 }, '{{couple.groom.nickname}}', { ...display, fontSize: 230 }, { animation: anim('letters', 1000, 200) }),
      text('cover-bride', { x: 60, y: 980, w: 960 }, '{{couple.bride.nickname}}', { ...display, fontSize: 230, textAlign: 'right' }, { animation: anim('letters', 1000, 600) }),
      text('cover-vertical', { x: 770, y: 1460, w: 560 }, 'Undangan pernikahan', { ...label, fontSize: 24 }, { rotation: -90 }),
      line('cover-rule', { x: 60, y: 1540, w: 640 }, '$text', 3),
      text('cover-date', { x: 60, y: 1580, w: 640 }, '{{events.akad.date}}', { ...sans, fontSize: 40, fontWeight: 700 }, { animation: anim('slide-up', 800, 900) }),
      text('cover-guest', { x: 60, y: 1660, w: 640 }, 'Untuk {{guest.name}}', { ...sans, fontSize: 32, color: '$muted' }, { animation: anim('slide-up', 800, 1000) }),
    ]),
    section('opening', 'opening', 1300, [
      rect('opening-stripe', { x: -100, y: 520, w: W + 200, h: 220 }, { fill: '$primary', rotation: -6, parallax: 0.3 }),
      text('opening-statement', { x: 60, y: 200, w: 960 }, 'Dua cerita,\nsatu bab baru.', { ...italic, fontSize: 130, color: '$text', textAlign: 'left' }, { animation: anim('letters', 1100) }),
      text('opening-text', { x: 60, y: 860, w: 880 }, 'Dengan memohon rahmat Tuhan Yang Maha Esa, kami mengundang Bapak/Ibu/Saudara/i untuk merayakan pernikahan kami.', { ...sans, fontSize: 36 }, { animation: anim('slide-up', 900, 200) }),
    ], '$surface'),
    section('couple', 'couple', 1900, [
      text('couple-label', { x: 60, y: 120, w: 960 }, 'Mempelai', label, { animation: anim('fade', 800) }),
      ...person('groom', 'groom', '01', 260, 'left'),
      ...person('bride', 'bride', '02', 1020, 'right'),
    ]),
    section('event', 'event', 1900, [
      text('event-label', { x: 60, y: 120, w: 960 }, 'Waktu & tempat', label, { animation: anim('fade', 800) }),
      ...eventBlock('akad', 'akad', 'Akad', 260),
      ...eventBlock('resepsi', 'resepsi', 'Resepsi', 1060),
    ]),
    section('closing', 'closing', 1400, [
      text('closing-big', { x: 60, y: 200, w: 960 }, 'Sampai\nbertemu', { ...display, fontSize: 190 }, { animation: anim('letters', 1100) }),
      text('closing-names', { x: 60, y: 720, w: 960 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...italic, fontSize: 80, textAlign: 'left' }, { animation: anim('slide-up', 900, 400) }),
      text('closing-text', { x: 60, y: 880, w: 840 }, 'Terima kasih atas doa dan kehadirannya.', { ...sans, fontSize: 34, color: '$muted' }, { animation: anim('fade', 900, 600) }),
    ], '$background'),
  ],
};
