import { anim, cx, diamond, ellipse, line, rect, section, text, W } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Sekar Jagad: classic Javanese. Double frames, "wajik" (diamond) motifs that drift with the
 * scroll, Javanese script greetings, krama wording.
 */

const FONTS = { heading: 'Cinzel', body: 'Cormorant Garamond', script: 'Great Vibes' };

// Javanese script: "Sugeng Rawuh" (welcome) and "Matur Nuwun" (thank you).
const SUGENG_RAWUH = 'ꦱꦸꦒꦼꦁꦫꦮꦸꦃ';
const MATUR_NUWUN = 'ꦩꦠꦸꦂꦤꦸꦮꦸꦤ꧀';

const body = { fontFamily: '$body', color: '$text', lineHeight: 1.45 } as const;
const caps = { fontFamily: '$heading', color: '$primary', letterSpacing: 6, textTransform: 'uppercase' } as const;

function eventCard(prefix: string, kind: 'akad' | 'resepsi', title: string, top: number) {
  return [
    rect(`${prefix}-card`, { x: 90, y: top, w: 900, h: 760 }, { fill: '$surface', stroke: { color: '$secondary', width: 2 }, radius: 24, animation: anim('fade', 900) }),
    diamond(`${prefix}-wajik`, W / 2, top, 70, { fill: '$secondary', stroke: { color: '$surface', width: 8 } }),
    text(`${prefix}-title`, { x: cx(800), y: top + 90, w: 800 }, title, { ...caps, fontSize: 54, fontWeight: 600 }, { animation: anim('wipe-up', 900, 100) }),
    text(`${prefix}-date`, { x: cx(800), y: top + 210, w: 800 }, `{{events.${kind}.date}}`, { ...body, fontSize: 42, fontWeight: 600 }, { animation: anim('fade', 900, 250) }),
    text(`${prefix}-time`, { x: cx(800), y: top + 280, w: 800 }, `{{events.${kind}.time}}`, { ...body, fontSize: 38 }, { animation: anim('fade', 900, 350) }),
    line(`${prefix}-line`, { x: cx(260), y: top + 370, w: 260 }, '$accent', 2),
    text(`${prefix}-venue`, { x: cx(800), y: top + 420, w: 800 }, `{{events.${kind}.venue}}`, { ...caps, fontSize: 34, letterSpacing: 3 }, { animation: anim('fade', 900, 450) }),
    text(`${prefix}-address`, { x: cx(760), y: top + 500, w: 760 }, `{{events.${kind}.address}}`, { ...body, fontSize: 32, color: '$muted' }, { animation: anim('fade', 900, 550) }),
  ];
}

function person(prefix: string, role: 'groom' | 'bride', top: number) {
  return [
    ellipse(`${prefix}-frame`, { x: cx(380), y: top, w: 380, h: 380 }, { fill: '$surface', stroke: { color: '$accent', width: 3 }, parallax: 0.15 }),
    ellipse(`${prefix}-frame-inner`, { x: cx(340), y: top + 20, w: 340, h: 340 }, { stroke: { color: '$secondary', width: 1 }, parallax: 0.15 }),
    text(`${prefix}-nick`, { x: cx(380), y: top + 130, w: 380 }, `{{couple.${role}.nickname}}`, { fontFamily: '$script', fontSize: 96, color: '$primary', lineHeight: 1 }, { animation: anim('zoom-in', 1000), parallax: 0.15 }),
    text(`${prefix}-name`, { x: cx(940), y: top + 440, w: 940 }, `{{couple.${role}.name}}`, { ...caps, fontSize: 48, letterSpacing: 3, fontWeight: 600 }, { animation: anim('wipe-up', 900, 150) }),
    text(`${prefix}-parents`, { x: cx(860), y: top + 530, w: 860 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...body, fontSize: 34, color: '$muted' }, { animation: anim('fade', 900, 300) }),
  ];
}

export const jawa: TemplateDefinition = {
  id: 'sekar-jagad',
  name: 'Sekar Jagad',
  category: 'jawa',
  description: 'Nuansa keraton: bingkai ganda, motif wajik, aksara Jawa, dan sapaan krama.',
  tags: ['jawa', 'klasik', 'adat', 'aksara jawa', 'emas'],
  variants: [
    {
      id: 'sogan',
      name: 'Sogan',
      theme: {
        colors: { primary: '#6B3F1D', secondary: '#C8A15A', accent: '#A67C2E', background: '#F6EEDF', surface: '#FFF9EE', text: '#3B2414', muted: '#8C6E52' },
        fonts: FONTS,
      },
    },
    {
      id: 'wulung',
      name: 'Wulung',
      theme: {
        colors: { primary: '#E3C27A', secondary: '#C9A24B', accent: '#C9A24B', background: '#141833', surface: '#1E2340', text: '#F3E9D2', muted: '#B8AE97' },
        fonts: FONTS,
      },
    },
    {
      id: 'ijo-pupus',
      name: 'Ijo Pupus',
      theme: {
        colors: { primary: '#3F5A36', secondary: '#C9B27C', accent: '#A88B45', background: '#F1F0E2', surface: '#FBFAF0', text: '#26331F', muted: '#6E7A62' },
        fonts: FONTS,
      },
    },
    {
      id: 'bang-bangan',
      name: 'Bang Bangan',
      theme: {
        colors: { primary: '#7A1F1F', secondary: '#C9A24B', accent: '#B8862E', background: '#F7ECDD', surface: '#FFF8EE', text: '#3A1A12', muted: '#8C6450' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      rect('cover-frame', { x: 50, y: 50, w: 980, h: 1820 }, { stroke: { color: '$accent', width: 3 } }),
      rect('cover-frame-inner', { x: 74, y: 74, w: 932, h: 1772 }, { stroke: { color: '$secondary', width: 1 } }),
      diamond('cover-wajik-top', W / 2, 210, 110, { fill: '$secondary', parallax: 0.35 }),
      diamond('cover-wajik-top-in', W / 2, 210, 56, { fill: '$background', parallax: 0.35 }),
      diamond('cover-wajik-l', 230, 210, 40, { fill: '$accent', parallax: 0.5 }),
      diamond('cover-wajik-r', 850, 210, 40, { fill: '$accent', parallax: 0.5 }),
      text('cover-aksara', { x: cx(800), y: 360, w: 800 }, SUGENG_RAWUH, { fontFamily: 'Noto Sans Javanese', fontSize: 46, color: '$accent' }, { animation: anim('fade', 1200) }),
      text('cover-label', { x: cx(860), y: 520, w: 860 }, 'Pawiwahan', { ...caps, fontSize: 38, letterSpacing: 12, color: '$muted' }, { animation: anim('wipe-up', 900, 200) }),
      text('cover-names', { x: cx(960), y: 640, w: 960 }, '{{couple.groom.nickname}}\n&\n{{couple.bride.nickname}}', { fontFamily: '$script', fontSize: 150, color: '$primary', lineHeight: 1 }, { animation: anim('letters', 1600, 400) }),
      text('cover-date', { x: cx(860), y: 1200, w: 860 }, '{{events.akad.date}}', { ...body, fontSize: 42, fontWeight: 600 }, { animation: anim('fade', 900, 900) }),
      line('cover-line', { x: cx(300), y: 1290, w: 300 }, '$accent', 2),
      text('cover-guest', { x: cx(860), y: 1350, w: 860 }, 'Katur dhumateng\n{{guest.name}}', { ...body, fontSize: 40 }, { animation: anim('fade', 900, 1100) }),
      diamond('cover-wajik-bottom', W / 2, 1700, 90, { stroke: { color: '$accent', width: 3 }, parallax: -0.3 }),
      diamond('cover-wajik-bottom-in', W / 2, 1700, 36, { fill: '$secondary', parallax: -0.3 }),
    ]),
    section('opening', 'opening', 1500, [
      diamond('opening-gunungan-1', W / 2, 330, 300, { fill: '$secondary', opacity: 0.25, parallax: 0.4 }),
      diamond('opening-gunungan-2', W / 2, 330, 200, { fill: '$secondary', opacity: 0.45, parallax: 0.3 }),
      diamond('opening-gunungan-3', W / 2, 330, 100, { fill: '$accent', parallax: 0.2 }),
      text('opening-title', { x: cx(860), y: 600, w: 860 }, 'Sugeng Rawuh', { ...caps, fontSize: 60, letterSpacing: 8, fontWeight: 600 }, { animation: anim('wipe-up', 900) }),
      text('opening-krama', { x: cx(860), y: 730, w: 860 }, 'Kanthi nyuwun sih rahmatipun Gusti Ingkang Maha Kuwaos, kawula badhe ngawontenaken pahargyan pawiwahan putra-putri kawula.', { ...body, fontSize: 40, fontStyle: 'italic' }, { animation: anim('fade', 1200, 200) }),
      text('opening-id', { x: cx(820), y: 1060, w: 820 }, 'Dengan memohon rahmat Tuhan Yang Maha Kuasa, kami bermaksud menyelenggarakan pernikahan putra-putri kami.', { ...body, fontSize: 32, color: '$muted' }, { animation: anim('fade', 1200, 400) }),
    ], '$surface'),
    section('couple', 'couple', 2100, [
      text('couple-title', { x: cx(800), y: 120, w: 800 }, 'Mempelai', { ...caps, fontSize: 52, letterSpacing: 10 }, { animation: anim('wipe-up', 900) }),
      ...person('groom', 'groom', 260),
      text('couple-and', { x: cx(300), y: 1000, w: 300 }, '&', { fontFamily: '$script', fontSize: 140, color: '$accent', lineHeight: 1 }, { animation: anim('zoom-in', 900), parallax: -0.2 }),
      ...person('bride', 'bride', 1220),
    ]),
    section('event', 'event', 2100, [
      text('event-title', { x: cx(860), y: 110, w: 860 }, 'Rangkaian Acara', { ...caps, fontSize: 54, letterSpacing: 8, fontWeight: 600 }, { animation: anim('wipe-up', 900) }),
      ...eventCard('akad', 'akad', 'Akad Nikah', 300),
      ...eventCard('resepsi', 'resepsi', 'Resepsi', 1200),
    ]),
    section('closing', 'closing', 1500, [
      // Frames sit at the bottom of the layer stack so the editor can click what is inside them.
      rect('closing-frame', { x: 50, y: 50, w: 980, h: 1400 }, { stroke: { color: '$accent', width: 3 } }),
      diamond('closing-wajik', W / 2, 220, 90, { fill: '$secondary', parallax: 0.3 }),
      text('closing-aksara', { x: cx(800), y: 360, w: 800 }, MATUR_NUWUN, { fontFamily: 'Noto Sans Javanese', fontSize: 44, color: '$accent' }, { animation: anim('fade', 1200) }),
      text('closing-title', { x: cx(860), y: 470, w: 860 }, 'Matur Nuwun', { ...caps, fontSize: 64, letterSpacing: 8, fontWeight: 600 }, { animation: anim('wipe-up', 900, 200) }),
      text('closing-text', { x: cx(860), y: 610, w: 860 }, 'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.', { ...body, fontSize: 38 }, { animation: anim('fade', 1200, 300) }),
      text('closing-names', { x: cx(960), y: 960, w: 960 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { fontFamily: '$script', fontSize: 110, color: '$primary', lineHeight: 1 }, { animation: anim('letters', 1400, 500) }),
    ], '$background'),
  ],
};
