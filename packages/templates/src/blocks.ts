import type { ColorValue, DesignElementInput, DesignSectionInput, GalleryLayout, WidgetElement } from '@wedding/design-schema';
import { anim, cx, section, text } from './helpers';

/**
 * Sections every full template has (countdown, story, gallery, RSVP, wishes, gift, map) built from
 * the template's own heading and look, so new templates only write what makes them different.
 */

type WidgetInput = Omit<WidgetElement, 'rotation' | 'opacity' | 'locked' | 'hidden' | 'style' | 'widget'> & {
  widget: Extract<DesignElementInput, { type: 'widget' }>['widget'];
  style?: Partial<WidgetElement['style']>;
};
export const widget = (w: WidgetInput): DesignElementInput => w as DesignElementInput;

export interface BlockLook {
  /** Element id prefix, e.g. "bh". */
  prefix: string;
  /** Label + title (+ ornament); returns the elements and the y below them. */
  heading: (id: string, label: string, title: string, top: number) => { elements: DesignElementInput[]; bottom: number };
  /** Body text style for the short paragraphs under headings. */
  muted: { fontFamily: string; color: ColorValue; lineHeight: number; fontSize?: number; fontWeight?: number };
  /** Backgrounds alternate between these two. */
  backgrounds: [ColorValue, ColorValue];
  /** Card colour inside widgets on each background. */
  surfaces: [ColorValue, ColorValue];
  /**
   * Extra decoration per section (ornaments in corners, ...). `kind` lets a look keep its ornaments
   * clear of a widget, e.g. away from the story timeline, which grows downwards along the left.
   */
  decorate?: (id: string, height: number, kind: DesignSectionInput['kind']) => DesignElementInput[];
}

const rise = (delay = 0) => anim('slide-up', 1600, delay);
const soft = (delay = 0) => anim('fade', 1800, delay);

function block(look: BlockLook, kind: DesignSectionInput['kind'], key: string, label: string, title: string, index: 0 | 1, body: (top: number, surface: ColorValue) => { elements: DesignElementInput[]; bottom: number }) {
  const id = `${look.prefix}-${key}`;
  const head = look.heading(id, label, title, 110);
  const content = body(head.bottom + 40, look.surfaces[index]);
  const height = Math.ceil((content.bottom + 90) / 10) * 10;
  return section(key, kind, height, [...(look.decorate?.(id, height, kind) ?? []), ...head.elements, ...content.elements], look.backgrounds[index]);
}

export function countdownSection(look: BlockLook, index: 0 | 1 = 1): DesignSectionInput {
  return block(look, 'countdown', 'countdown', 'Save the Date', 'Menuju Hari Bahagia', index, (top, surface) => ({
    elements: [
      widget({
        id: `${look.prefix}-countdown-widget`,
        type: 'widget',
        x: 90,
        y: top,
        width: 900,
        height: 330,
        widget: { kind: 'countdown', event: 'akad', finishedText: 'Hari bahagia telah tiba' },
        style: { surface, fontSize: 30 },
        animation: rise(300),
      }),
    ],
    bottom: top + 330,
  }));
}

export function storySection(look: BlockLook, index: 0 | 1 = 1): DesignSectionInput {
  return block(look, 'story', 'story', 'Perjalanan Cinta', 'Kisah Kami', index, (top, surface) => ({
    elements: [
      widget({
        id: `${look.prefix}-story-widget`,
        type: 'widget',
        x: 140,
        y: top,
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
        style: { surface },
        animation: rise(300),
      }),
    ],
    bottom: top + 1040,
  }));
}

/** Gallery box height per layout: the flowing layouts get room for about six photos. */
const GALLERY_HEIGHT: Record<GalleryLayout, number> = { grid: 1000, slide: 1180, carousel: 1000, bento: 1290, mosaic: 1300, stagger: 1500, stack: 1180, film: 1900 };

export function gallerySection(look: BlockLook, index: 0 | 1 = 0, radius = 16, layout: GalleryLayout = 'grid'): DesignSectionInput {
  const height = GALLERY_HEIGHT[layout];
  return block(look, 'gallery', 'gallery', 'Galeri', 'Potret Bahagia', index, (top) => ({
    elements: [
      widget({
        id: `${look.prefix}-gallery-widget`,
        type: 'widget',
        x: 60,
        y: top,
        width: 960,
        height,
        widget: { kind: 'gallery', images: [], layout, columns: 2, gap: 16, radius, autoplay: layout === 'slide' || layout === 'stack' },
        animation: soft(200),
      }),
    ],
    bottom: top + height,
  }));
}

export function rsvpSection(look: BlockLook, index: 0 | 1 = 1): DesignSectionInput {
  return block(look, 'rsvp', 'rsvp', 'RSVP', 'Konfirmasi Kehadiran', index, (top, surface) => ({
    elements: [
      text(`${look.prefix}-rsvp-text`, { x: cx(760), y: top, w: 760, h: 110 }, 'Mohon kesediaan Bapak/Ibu/Saudara/i untuk mengonfirmasi kehadiran.', { ...look.muted, fontSize: look.muted.fontSize ?? 32 }, { animation: rise(300) }),
      widget({
        id: `${look.prefix}-rsvp-widget`,
        type: 'widget',
        x: 140,
        y: top + 130,
        width: 800,
        height: 700,
        widget: { kind: 'rsvp', allowMaybe: true, askPax: true, whatsapp: '' },
        style: { surface },
        animation: rise(400),
      }),
    ],
    bottom: top + 830,
  }));
}

export function wishesSection(look: BlockLook, index: 0 | 1 = 0): DesignSectionInput {
  return block(look, 'wishes', 'wishes', 'Ucapan & Doa', 'Untuk Kedua Mempelai', index, (top, surface) => ({
    elements: [
      widget({
        id: `${look.prefix}-wishes-widget`,
        type: 'widget',
        x: 60,
        y: top,
        width: 960,
        height: 1380,
        widget: { kind: 'wishes', allowAudio: true, allowVideo: true, maxAudioSeconds: 60, maxVideoSeconds: 30 },
        style: { surface },
        animation: soft(200),
      }),
    ],
    bottom: top + 1380,
  }));
}

export function giftSection(look: BlockLook, index: 0 | 1 = 1): DesignSectionInput {
  return block(look, 'gift', 'gift', 'Amplop Digital', 'Tanda Kasih', index, (top, surface) => ({
    elements: [
      text(`${look.prefix}-gift-text`, { x: cx(780), y: top, w: 780, h: 160 }, 'Kehadiran dan doa restu Anda adalah hadiah terindah bagi kami. Bila ingin memberikan tanda kasih, dapat melalui:', { ...look.muted, fontSize: look.muted.fontSize ?? 32 }, { animation: rise(300) }),
      widget({
        id: `${look.prefix}-gift-widget`,
        type: 'widget',
        x: 90,
        y: top + 180,
        width: 900,
        height: 640,
        widget: { kind: 'gift', accounts: [], address: '' },
        style: { surface },
        animation: rise(400),
      }),
    ],
    bottom: top + 820,
  }));
}

/** The resepsi map, placed inside an event section at `top`. */
export function mapBlock(look: BlockLook, top: number, labelStyle: Parameters<typeof text>[3]): DesignElementInput[] {
  return [
    text(`${look.prefix}-map-label`, { x: cx(860), y: top, w: 860 }, 'Lokasi Resepsi', labelStyle, { animation: rise(0) }),
    widget({
      id: `${look.prefix}-map`,
      type: 'widget',
      x: 90,
      y: top + 60,
      width: 900,
      height: 500,
      widget: { kind: 'map', event: 'resepsi', buttonText: 'Buka Google Maps' },
      style: { surface: look.surfaces[0] },
      animation: soft(200),
    }),
  ];
}

export const OPENING_VERSE =
  'Dan di antara tanda-tanda kebesaran-Nya ialah Dia menciptakan pasangan-pasangan untukmu dari jenismu sendiri, agar kamu cenderung dan merasa tenteram kepadanya, dan Dia menjadikan di antaramu rasa kasih dan sayang.';
