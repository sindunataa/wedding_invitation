import type { DesignElementInput } from '@wedding/design-schema';
import {
  type BlockLook,
  countdownSection,
  gallerySection,
  giftSection,
  mapBlock,
  rsvpSection,
  storySection,
  widget,
  wishesSection,
} from './blocks';
import { anim, cx, photo, rect, section, text } from './helpers';
import type { TemplateDefinition } from './types';

/**
 * Sinema: cinematic and photo-led. Full-screen photos under a dark veil, thin serif capitals and an
 * airy script, one section per screen (slides) and a large photo panel on desktop. Every photo is a
 * slot the couple fills from the Media tab; any section can take a background video instead.
 */

const FONTS = { heading: 'Cormorant Garamond', body: 'Jost', script: 'Allura' };

const body = { fontFamily: '$body', color: '$text', lineHeight: 1.6, fontWeight: 300 } as const;
const muted = { ...body, color: '$muted' } as const;
const caps = { fontFamily: '$body', color: '$muted', letterSpacing: 8, textTransform: 'uppercase', fontWeight: 400 } as const;
const serif = { fontFamily: '$heading', color: '$primary', lineHeight: 1.15, fontWeight: 400 } as const;
const script = { fontFamily: '$script', color: '$primary', lineHeight: 1 } as const;

const slow = (delay = 0) => anim('fade', 2200, delay);
const rise = (delay = 0) => anim('slide-up', 1800, delay);
const blur = (delay = 0) => anim('blur-in', 2000, delay);

/** A full-screen photo slot under a veil of the background colour, so text stays readable. */
function backdrop(id: string, height: number, veil = 0.5): DesignElementInput[] {
  return [
    photo(`${id}-foto`, { x: 0, y: 0, w: 1080, h: height }, 0, { animation: anim('zoom-out', 2600, 0), name: 'Foto latar (ganti dari tab Media)' }),
    rect(`${id}-veil`, { x: 0, y: 0, w: 1080, h: height }, { fill: '$background', opacity: veil }),
  ];
}

function heading(id: string, label: string, title: string, top: number, size = 88) {
  const bottom = top + 70 + Math.round(size * 1.15 * 1.13 * (title.length > 22 ? 2 : 1));
  return {
    elements: [
      text(`${id}-label`, { x: cx(860), y: top, w: 860 }, label, { ...caps, fontSize: 24 }, { animation: slow(0) }),
      text(`${id}-title`, { x: cx(940), y: top + 60, w: 940 }, title, { ...serif, fontSize: size, fontStyle: 'italic' }, { animation: blur(200) }),
    ] as DesignElementInput[],
    bottom: bottom + 30,
  };
}

function person(id: string, role: 'groom' | 'bride', label: string): DesignElementInput[] {
  return [
    ...backdrop(id, 1920, 0.45),
    text(`${id}-label`, { x: cx(700), y: 1080, w: 700 }, label, { ...caps, fontSize: 24, color: '$text' }, { animation: slow(200) }),
    text(`${id}-nick`, { x: cx(940), y: 1150, w: 940 }, `{{couple.${role}.nickname}}`, { ...script, fontSize: 150 }, { animation: blur(300) }),
    text(`${id}-name`, { x: cx(900), y: 1340, w: 900 }, `{{couple.${role}.name}}`, { ...serif, fontSize: 46 }, { animation: rise(500) }),
    text(`${id}-parents`, { x: cx(820), y: 1430, w: 820 }, `{{couple.${role}.childOrder}}\n{{couple.${role}.father}} & {{couple.${role}.mother}}`, { ...body, fontSize: 30 }, { animation: rise(650) }),
    text(`${id}-ig`, { x: cx(500), y: 1600, w: 500 }, `{{couple.${role}.instagram}}`, { ...caps, fontSize: 22, letterSpacing: 4, color: '$text' }, { animation: slow(800) }),
  ];
}

function eventBlock(id: string, kind: 'akad' | 'resepsi', title: string, top: number): DesignElementInput[] {
  return [
    text(`${id}-title`, { x: cx(800), y: top, w: 800 }, title, { ...serif, fontSize: 72, fontStyle: 'italic' }, { animation: blur(0) }),
    text(`${id}-date`, { x: cx(800), y: top + 120, w: 800 }, `{{events.${kind}.date}}`, { ...caps, fontSize: 26, letterSpacing: 5, color: '$text' }, { animation: rise(150) }),
    text(`${id}-time`, { x: cx(800), y: top + 180, w: 800 }, `{{events.${kind}.time}}`, { ...body, fontSize: 32 }, { animation: rise(250) }),
    text(`${id}-venue`, { x: cx(800), y: top + 260, w: 800 }, `{{events.${kind}.venue}}`, { ...serif, fontSize: 44 }, { animation: rise(350) }),
    text(`${id}-address`, { x: cx(720), y: top + 340, w: 720, h: 140 }, `{{events.${kind}.address}}`, { ...muted, fontSize: 28 }, { animation: rise(450) }),
  ];
}

const look: BlockLook = {
  prefix: 'sn',
  heading: (id, label, title, top) => heading(id, label, title, top),
  muted: { ...muted },
  backgrounds: ['$background', '$surface'],
  surfaces: ['$surface', '$background'],
};

export const sinema: TemplateDefinition = {
  id: 'sinema',
  name: 'Sinema',
  category: 'sinematik',
  description: 'Sinematik: foto layar penuh dengan selubung gelap, satu section satu layar, panel foto besar di desktop. Cocok untuk foto dan video prewedding.',
  tags: ['sinematik', 'foto', 'video', 'modern', 'elegan', 'gelap', 'minimalis', 'slide', 'prewedding'],
  presentation: { mode: 'slides', desktop: 'split' },
  variants: [
    {
      id: 'senja',
      name: 'Senja',
      theme: {
        colors: { primary: '#F4EEE6', secondary: '#3A2F27', accent: '#D9B38C', background: '#16120F', surface: '#221C17', text: '#F4EEE6', muted: '#C9BBAA' },
        fonts: FONTS,
      },
    },
    {
      id: 'laut',
      name: 'Laut',
      theme: {
        colors: { primary: '#EEF3F6', secondary: '#24333F', accent: '#9CC3D5', background: '#0E1820', surface: '#16232D', text: '#EEF3F6', muted: '#A9B8C3' },
        fonts: FONTS,
      },
    },
    {
      id: 'hitam',
      name: 'Hitam Putih',
      theme: {
        colors: { primary: '#FFFFFF', secondary: '#2A2A2A', accent: '#C8C8C8', background: '#0C0C0C', surface: '#181818', text: '#F2F2F2', muted: '#B3B3B3' },
        fonts: FONTS,
      },
    },
    {
      id: 'krem',
      name: 'Krem',
      theme: {
        colors: { primary: '#2A2420', secondary: '#D9CFC2', accent: '#8C6A4A', background: '#EFE8DE', surface: '#F8F4EE', text: '#2A2420', muted: '#6E6258' },
        fonts: FONTS,
      },
    },
  ],
  sections: [
    section('cover', 'cover', 1920, [
      ...backdrop('sn-cover', 1920, 0.4),
      text('sn-cover-label', { x: cx(800), y: 1060, w: 800 }, "We're getting married", { ...caps, fontSize: 26, color: '$text' }, { animation: slow(400) }),
      text('sn-cover-names', { x: cx(960), y: 1130, w: 960 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...script, fontSize: 130 }, { animation: blur(600) }),
      text('sn-cover-date', { x: cx(800), y: 1320, w: 800 }, '{{events.akad.date}}', { ...caps, fontSize: 26, letterSpacing: 6, color: '$text' }, { animation: slow(900) }),
      text('sn-cover-guest', { x: cx(760), y: 1560, w: 760 }, 'Kepada\n{{guest.name}}', { ...body, fontSize: 32, lineHeight: 1.4 }, { animation: rise(1100) }),
      widget({ id: 'sn-music', type: 'widget', x: 940, y: 1760, width: 100, height: 100, widget: { kind: 'music', autoplay: true, loop: true } }),
    ]),
    section('opening', 'opening', 1920, [
      photo('sn-opening-foto', { x: cx(620), y: 300, w: 620, h: 780 }, 0, { animation: anim('zoom-out', 2200, 0) }),
      text('sn-opening-quote', { x: cx(820), y: 1170, w: 820, h: 420 }, '“Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu merasa tenteram kepadanya.”', { ...serif, fontSize: 40, fontStyle: 'italic', lineHeight: 1.5, color: '$text' }, { animation: blur(300) }),
      text('sn-opening-source', { x: cx(600), y: 1620, w: 600 }, 'QS. Ar-Rum: 21', { ...caps, fontSize: 22 }, { animation: slow(600) }),
    ]),
    section('couple', 'couple', 1920, person('sn-groom', 'groom', 'The Groom')),
    section('couple-bride', 'custom', 1920, person('sn-bride', 'bride', 'The Bride'), '$surface'),
    countdownSection(look),
    section('event', 'event', 2200, [
      ...heading('sn-event', 'Save the date', 'Hari yang Kami Nantikan', 140).elements,
      ...eventBlock('sn-akad', 'akad', 'Akad Nikah', 500),
      rect('sn-event-rule', { x: cx(120), y: 1010, w: 120, h: 2 }, { fill: '$accent' }),
      ...eventBlock('sn-resepsi', 'resepsi', 'Resepsi', 1060),
      ...mapBlock(look, 1580, { ...caps, fontSize: 24 }),
    ]),
    storySection(look),
    gallerySection(look, 0, 4),
    rsvpSection(look),
    wishesSection(look),
    giftSection(look),
    section('closing', 'closing', 1920, [
      ...backdrop('sn-closing', 1920, 0.5),
      text('sn-closing-title', { x: cx(860), y: 1000, w: 860 }, 'Terima kasih', { ...serif, fontSize: 96, fontStyle: 'italic' }, { animation: blur(200) }),
      text('sn-closing-text', { x: cx(780), y: 1150, w: 780, h: 200 }, 'Atas doa dan kehadiran Bapak/Ibu/Saudara/i di hari bahagia kami.', { ...body, fontSize: 32 }, { animation: rise(400) }),
      text('sn-closing-names', { x: cx(900), y: 1400, w: 900 }, '{{couple.groom.nickname}} & {{couple.bride.nickname}}', { ...script, fontSize: 110 }, { animation: blur(700) }),
    ]),
  ],
};
