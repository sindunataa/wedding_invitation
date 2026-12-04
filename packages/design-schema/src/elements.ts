import { z } from 'zod';
import { animationSchema, assetRefSchema, colorValueSchema, fontValueSchema, idSchema, imageSrcSchema } from './primitives';

/**
 * Geometry is in design units relative to the section's top-left corner.
 * The section is `canvas.width` units wide (1080 by default); the renderer scales it to the screen.
 */
const elementBase = {
  id: idSchema,
  /** Optional label shown in the layers panel. */
  name: z.string().max(100).optional(),
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  /** Degrees, clockwise. */
  rotation: z.number().min(-360).max(360).default(0),
  opacity: z.number().min(0).max(1).default(1),
  locked: z.boolean().default(false),
  hidden: z.boolean().default(false),
  animation: animationSchema.optional(),
  /**
   * Scroll parallax on the public invitation: -1..1. Positive moves slower than the page (stays
   * behind), negative faster. 0 or missing = none. The editor canvas ignores it.
   */
  parallax: z.number().min(-1).max(1).optional(),
  /**
   * Full-screen desktop layout only: on wide screens the element reaches out to the screen edges,
   * its distance from the canvas edges becoming its distance from the screen edges (a backdrop photo
   * fills the screen, a label at the left margin moves to the screen's left). Ignored on phones, in
   * other layouts and by the editor canvas.
   */
  bleed: z.boolean().optional(),
};

export const textStyleSchema = z.object({
  fontFamily: fontValueSchema.default('$body'),
  fontSize: z.number().positive().max(1000),
  fontWeight: z.number().int().min(100).max(900).default(400),
  fontStyle: z.enum(['normal', 'italic']).default('normal'),
  color: colorValueSchema.default('$text'),
  textAlign: z.enum(['left', 'center', 'right', 'justify']).default('left'),
  /** Multiplier of fontSize. */
  lineHeight: z.number().positive().max(10).default(1.2),
  /** Design units. */
  letterSpacing: z.number().min(-100).max(100).default(0),
  textTransform: z.enum(['none', 'uppercase', 'lowercase', 'capitalize']).default('none'),
});
export type TextStyle = z.infer<typeof textStyleSchema>;

export const textElementSchema = z.object({
  ...elementBase,
  type: z.literal('text'),
  /**
   * Plain text. May contain placeholders such as "{{couple.groom.name}}" that the renderer fills
   * from wedding data, so one template works for any couple.
   */
  content: z.string().max(5000),
  style: textStyleSchema,
});

/** Crop rectangle as fractions (0..1) of the source image. */
export const cropSchema = z
  .object({
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    width: z.number().gt(0).max(1),
    height: z.number().gt(0).max(1),
  })
  .refine((c) => c.x + c.width <= 1 + 1e-9 && c.y + c.height <= 1 + 1e-9, {
    message: 'Area potong harus berada di dalam gambar',
  });

export const imageElementSchema = z.object({
  ...elementBase,
  type: z.literal('image'),
  src: imageSrcSchema,
  alt: z.string().max(300).default(''),
  fit: z.enum(['cover', 'contain', 'fill']).default('cover'),
  crop: cropSchema.optional(),
  borderRadius: z.number().min(0).default(0),
});

export const strokeSchema = z.object({
  color: colorValueSchema,
  width: z.number().min(0).max(200),
  style: z.enum(['solid', 'dashed', 'dotted']).default('solid'),
});

export const shapeElementSchema = z.object({
  ...elementBase,
  type: z.literal('shape'),
  shape: z.enum(['rect', 'ellipse', 'line']),
  fill: colorValueSchema.optional(),
  stroke: strokeSchema.optional(),
  /** Only used by "rect". */
  borderRadius: z.number().min(0).default(0),
});

// ---------------------------------------------------------------- widgets

/**
 * Interactive blocks of an invitation (countdown, gallery, ...). The canvas shows a placeholder;
 * the public renderer draws the real thing with the wedding's data.
 */
export const WIDGET_KINDS = ['countdown', 'gallery', 'map', 'music', 'gift', 'story', 'wishes', 'rsvp', 'stream', 'video', 'dresscode'] as const;
export type WidgetKind = (typeof WIDGET_KINDS)[number];

/** Which event a widget is about, as its placeholder key ("akad", "resepsi", "ngunduh_mantu"). */
const eventKeySchema = z.string().regex(/^[a-z_]{1,30}$/).default('akad');
const shortText = (max: number, fallback: string) => z.string().max(max).default(fallback);
/** An https link the couple pastes (live stream, YouTube...); empty until they do. */
const linkSchema = z
  .string()
  .trim()
  .max(500)
  .regex(/^(https:\/\/\S+)?$/, 'Link harus diawali https://')
  .default('');

export const widgetStyleSchema = z.object({
  fontFamily: fontValueSchema.default('$body'),
  /** Main text colour. */
  color: colorValueSchema.default('$text'),
  /** Buttons, numbers, highlights. */
  accent: colorValueSchema.default('$primary'),
  /** Cards and panels. */
  surface: colorValueSchema.default('$surface'),
  /** Base text size in design units. */
  fontSize: z.number().positive().max(200).default(32),
});

/**
 * How a gallery lays out its photos: grid (squares in columns), slide (one photo at a time, swipe or
 * arrows), carousel (a row of photos peeking in from the side), bento (a big photo among smaller
 * ones), mosaic (editorial grid of portrait tiles with wide ones), stagger (two columns, the right
 * one set lower), stack (cards stacked in 3D, the one in the middle in focus) and film (an archive of
 * prints in two loose columns, numbered "01 /" underneath, some in a paper frame).
 */
export const GALLERY_LAYOUTS = ['grid', 'slide', 'carousel', 'bento', 'mosaic', 'stagger', 'stack', 'film'] as const;
export type GalleryLayout = (typeof GALLERY_LAYOUTS)[number];

export const widgetSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('countdown'),
    event: eventKeySchema,
    finishedText: shortText(120, 'Hari bahagia telah tiba'),
    /** A button under the clock that adds the event to the guest's calendar. */
    calendarButton: z.boolean().default(true),
    calendarText: shortText(40, 'Tambah ke Kalender'),
  }),
  z.object({
    kind: z.literal('gallery'),
    images: z.array(assetRefSchema).max(60).default([]),
    layout: z.enum(GALLERY_LAYOUTS).default('grid'),
    /** Grid only. */
    columns: z.number().int().min(1).max(4).default(2),
    /** Slide and stack: move on to the next photo by themselves every few seconds. */
    autoplay: z.boolean().default(false),
    /** Design units. */
    gap: z.number().min(0).max(100).default(12),
    radius: z.number().min(0).max(200).default(16),
  }),
  z.object({
    kind: z.literal('map'),
    event: eventKeySchema,
    buttonText: shortText(40, 'Buka Google Maps'),
  }),
  z.object({
    kind: z.literal('music'),
    /** Uploaded audio (`asset:<id>`). */
    src: assetRefSchema.optional(),
    autoplay: z.boolean().default(true),
    loop: z.boolean().default(true),
  }),
  z.object({
    kind: z.literal('gift'),
    accounts: z
      .array(
        z.object({
          provider: z.string().max(40),
          number: z.string().max(60),
          holder: z.string().max(80),
        }),
      )
      .max(10)
      .default([]),
    address: z.string().max(500).default(''),
  }),
  z.object({
    kind: z.literal('story'),
    items: z
      .array(z.object({ date: z.string().max(40), title: z.string().max(80), text: z.string().max(600) }))
      .max(20)
      .default([]),
  }),
  z.object({
    kind: z.literal('wishes'),
    allowAudio: z.boolean().default(true),
    allowVideo: z.boolean().default(true),
    maxAudioSeconds: z.number().int().min(5).max(120).default(60),
    maxVideoSeconds: z.number().int().min(5).max(60).default(30),
  }),
  z.object({
    kind: z.literal('rsvp'),
    /** Offer "Masih ragu" next to attending / not attending. */
    allowMaybe: z.boolean().default(true),
    /** Ask how many people come (up to the guest's quota). */
    askPax: z.boolean().default(true),
    /**
     * The couple's WhatsApp number. When set, guests without a personal link can still confirm by
     * sending a prefilled WhatsApp message, and guests with one can also send it after saving.
     */
    whatsapp: z
      .string()
      .trim()
      .max(24)
      .regex(/^[0-9+()\s-]*$/, 'Nomor WhatsApp hanya boleh berisi angka')
      .default(''),
  }),
  z.object({
    kind: z.literal('stream'),
    /** YouTube Live, Instagram, Zoom, Google Meet, ... */
    url: linkSchema,
    /** Which event is streamed (its date and time are shown). */
    event: eventKeySchema,
    buttonText: shortText(40, 'Tonton Siaran Langsung'),
    note: shortText(240, 'Bagi yang berhalangan hadir, saksikan momen bahagia kami secara langsung.'),
  }),
  z.object({
    kind: z.literal('video'),
    /** YouTube or Vimeo link (watch, share or embed form). */
    url: linkSchema,
    caption: shortText(120, ''),
  }),
  z.object({
    kind: z.literal('dresscode'),
    /** Theme tokens or hex colours shown as swatches. */
    colors: z.array(colorValueSchema).min(1).max(8).default(['$primary', '$secondary', '$accent']),
    note: shortText(240, 'Kami mengundang Anda mengenakan pakaian dengan warna-warna berikut.'),
  }),
]);

export const widgetElementSchema = z.object({
  ...elementBase,
  type: z.literal('widget'),
  widget: widgetSchema,
  style: widgetStyleSchema.default({
    fontFamily: '$body',
    color: '$text',
    accent: '$primary',
    surface: '$surface',
    fontSize: 32,
  }),
});

export const elementSchema = z.discriminatedUnion('type', [
  textElementSchema,
  imageElementSchema,
  shapeElementSchema,
  widgetElementSchema,
]);

export type TextElement = z.infer<typeof textElementSchema>;
export type ImageElement = z.infer<typeof imageElementSchema>;
export type ShapeElement = z.infer<typeof shapeElementSchema>;
export type WidgetElement = z.infer<typeof widgetElementSchema>;
export type Widget = z.infer<typeof widgetSchema>;
export type WidgetStyle = z.infer<typeof widgetStyleSchema>;
export type DesignElement = z.infer<typeof elementSchema>;
export type DesignElementType = DesignElement['type'];
export type DesignElementInput = z.input<typeof elementSchema>;
