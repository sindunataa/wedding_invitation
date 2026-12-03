import {
  type DesignDocument,
  type DesignElement,
  type DesignSection,
  elementSchema,
  type ImageElement,
  type SectionKind,
  sectionSchema,
  type ShapeElement,
  type TextElement,
  type WidgetElement,
  type WidgetKind,
} from '@wedding/design-schema';
import type { Geometry } from './geometry';
import { collectIds, createId } from './ids';

/**
 * Pure operations on a Design JSON document. They mutate the document passed in (the editor
 * calls them inside its `update()`), and never touch the canvas.
 */

/** Deep copy of plain JSON data (Design JSON never holds dates, maps or functions). */
export function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export interface ElementRef {
  section: DesignSection;
  sectionIndex: number;
  element: DesignElement;
  index: number;
}

export function findSection(doc: DesignDocument, sectionId: string): DesignSection | undefined {
  return doc.sections.find((s) => s.id === sectionId);
}

export function findElement(doc: DesignDocument, elementId: string): ElementRef | undefined {
  for (let sectionIndex = 0; sectionIndex < doc.sections.length; sectionIndex++) {
    const section = doc.sections[sectionIndex]!;
    const index = section.elements.findIndex((e) => e.id === elementId);
    if (index !== -1) {
      return { section, sectionIndex, element: section.elements[index]!, index };
    }
  }
  return undefined;
}

function requireSection(doc: DesignDocument, sectionId: string): DesignSection {
  const section = findSection(doc, sectionId);
  if (!section) throw new Error(`Unknown section ${sectionId}`);
  return section;
}

/** Centres a box of the given size in the section. */
function centered(doc: DesignDocument, section: DesignSection, width: number, height: number) {
  return {
    x: Math.round((doc.canvas.width - width) / 2),
    y: Math.round(Math.max(0, (section.height - height) / 2)),
    width,
    height,
  };
}

// ---------------------------------------------------------------- elements

export const TEXT_PRESETS = {
  heading: { content: 'Judul', fontFamily: '$heading', fontSize: 72, fontWeight: 600 },
  body: { content: 'Tulis teks di sini', fontFamily: '$body', fontSize: 36, fontWeight: 400 },
  script: {
    content: '{{couple.groom.nickname}} & {{couple.bride.nickname}}',
    fontFamily: '$script',
    fontSize: 110,
    fontWeight: 400,
  },
} as const;
export type TextPreset = keyof typeof TEXT_PRESETS;

/** Adds a text element in the middle of the section, on top of everything. */
export function addText(doc: DesignDocument, sectionId: string, preset: TextPreset = 'body'): TextElement {
  const section = requireSection(doc, sectionId);
  const p = TEXT_PRESETS[preset];
  const width = Math.min(800, doc.canvas.width);
  const height = Math.round(p.fontSize * 1.3);
  const element = elementSchema.parse({
    id: createId('text', collectIds(doc)),
    type: 'text',
    ...centered(doc, section, width, height),
    content: p.content,
    style: {
      fontFamily: p.fontFamily,
      fontSize: p.fontSize,
      fontWeight: p.fontWeight,
      color: preset === 'script' ? '$primary' : '$text',
      textAlign: 'center',
    },
  }) as TextElement;
  section.elements.push(element);
  return element;
}

export function addShape(
  doc: DesignDocument,
  sectionId: string,
  shape: ShapeElement['shape'],
): ShapeElement {
  const section = requireSection(doc, sectionId);
  const size =
    shape === 'line' ? { width: 400, height: 4 } : shape === 'ellipse' ? { width: 300, height: 300 } : { width: 500, height: 300 };
  const element = elementSchema.parse({
    id: createId('shape', collectIds(doc)),
    type: 'shape',
    shape,
    ...centered(doc, section, size.width, size.height),
    ...(shape === 'line'
      ? { stroke: { color: '$accent', width: 4 } }
      : { fill: '$secondary', borderRadius: shape === 'rect' ? 24 : 0 }),
  }) as ShapeElement;
  section.elements.push(element);
  return element;
}

export function addImage(doc: DesignDocument, sectionId: string, src: string, alt = ''): ImageElement {
  const section = requireSection(doc, sectionId);
  const element = elementSchema.parse({
    id: createId('image', collectIds(doc)),
    type: 'image',
    ...centered(doc, section, 600, 800),
    src,
    alt,
  }) as ImageElement;
  section.elements.push(element);
  return element;
}

/** Starting size of each widget (design units, canvas 1080 wide). */
export const WIDGET_SIZES: Record<WidgetKind, { width: number; height: number }> = {
  countdown: { width: 900, height: 240 },
  gallery: { width: 960, height: 960 },
  map: { width: 900, height: 640 },
  music: { width: 140, height: 140 },
  gift: { width: 900, height: 720 },
  story: { width: 900, height: 1100 },
  wishes: { width: 960, height: 1400 },
  rsvp: { width: 900, height: 760 },
  stream: { width: 900, height: 520 },
  video: { width: 960, height: 600 },
  dresscode: { width: 900, height: 480 },
};

/** Adds a widget with sensible starting content (the couple edits it in the properties panel). */
export function addWidget(doc: DesignDocument, sectionId: string, kind: WidgetKind): WidgetElement {
  const section = requireSection(doc, sectionId);
  const { width, height } = WIDGET_SIZES[kind];
  const starter: Record<WidgetKind, Record<string, unknown>> = {
    countdown: { event: 'akad' },
    gallery: {},
    map: { event: 'akad' },
    music: {},
    gift: { accounts: [{ provider: 'BCA', number: '1234567890', holder: 'Nama Pemilik Rekening' }] },
    story: {
      items: [
        { date: '2019', title: 'Pertama bertemu', text: 'Ceritakan bagaimana kalian pertama kali bertemu.' },
        { date: '2025', title: 'Lamaran', text: 'Momen ketika semuanya menjadi serius.' },
      ],
    },
    wishes: {},
    rsvp: {},
    stream: { event: 'resepsi' },
    video: {},
    dresscode: {},
  };
  const element = elementSchema.parse({
    id: createId('widget', collectIds(doc)),
    type: 'widget',
    ...centered(doc, section, width, height),
    widget: { kind, ...starter[kind] },
  }) as WidgetElement;
  section.elements.push(element);
  return element;
}

export function removeElement(doc: DesignDocument, elementId: string): boolean {
  const ref = findElement(doc, elementId);
  if (!ref) return false;
  ref.section.elements.splice(ref.index, 1);
  return true;
}

/** Copy placed slightly down-right of the original, directly above it in the layer order. */
export function duplicateElement(doc: DesignDocument, elementId: string, offset = 24): DesignElement | undefined {
  const ref = findElement(doc, elementId);
  if (!ref) return undefined;
  const copy = cloneJson(ref.element);
  copy.id = createId(copy.type, collectIds(doc));
  copy.x += offset;
  copy.y += offset;
  copy.locked = false;
  ref.section.elements.splice(ref.index + 1, 0, copy);
  return copy;
}

export type LayerMove = 'forward' | 'backward' | 'front' | 'back';

/** Changes drawing order inside the section. Returns false when nothing moved. */
export function moveLayer(doc: DesignDocument, elementId: string, move: LayerMove): boolean {
  const ref = findElement(doc, elementId);
  if (!ref) return false;
  const list = ref.section.elements;
  const last = list.length - 1;
  const target =
    move === 'forward' ? ref.index + 1 : move === 'backward' ? ref.index - 1 : move === 'front' ? last : 0;
  if (target < 0 || target > last || target === ref.index) return false;
  const [element] = list.splice(ref.index, 1);
  list.splice(target, 0, element!);
  return true;
}

/** Applies a typed change to one element: `updateElement(doc, id, (el) => { el.opacity = 0.5 })`. */
export function updateElement(
  doc: DesignDocument,
  elementId: string,
  mutate: (element: DesignElement) => void,
): boolean {
  const ref = findElement(doc, elementId);
  if (!ref) return false;
  mutate(ref.element);
  return true;
}

export function setGeometry(doc: DesignDocument, elementId: string, geometry: Geometry): boolean {
  return updateElement(doc, elementId, (el) => {
    Object.assign(el, geometry);
  });
}

/** Arrow-key nudge. */
export function nudge(doc: DesignDocument, elementId: string, dx: number, dy: number): boolean {
  return updateElement(doc, elementId, (el) => {
    if (el.locked) return;
    el.x += dx;
    el.y += dy;
  });
}

// ---------------------------------------------------------------- sections

export const DEFAULT_SECTION_HEIGHT = 1600;
export const MAX_SECTIONS = 50;

export function addSection(
  doc: DesignDocument,
  kind: SectionKind = 'custom',
  afterSectionId?: string,
): DesignSection | undefined {
  if (doc.sections.length >= MAX_SECTIONS) return undefined;
  const section = sectionSchema.parse({
    id: createId('section', collectIds(doc)),
    kind,
    height: DEFAULT_SECTION_HEIGHT,
    background: { color: '$background' },
  });
  const after = afterSectionId ? doc.sections.findIndex((s) => s.id === afterSectionId) : -1;
  doc.sections.splice(after === -1 ? doc.sections.length : after + 1, 0, section);
  return section;
}

/** Copy of a section (with fresh ids for it and every element) right below the original. */
export function duplicateSection(doc: DesignDocument, sectionId: string): DesignSection | undefined {
  const index = doc.sections.findIndex((s) => s.id === sectionId);
  if (index === -1 || doc.sections.length >= MAX_SECTIONS) return undefined;
  const taken = collectIds(doc);
  const copy = cloneJson(doc.sections[index]!);
  copy.id = createId('section', taken);
  for (const element of copy.elements) {
    element.id = createId(element.type, taken);
  }
  doc.sections.splice(index + 1, 0, copy);
  return copy;
}

export function moveSection(doc: DesignDocument, sectionId: string, delta: -1 | 1): boolean {
  const index = doc.sections.findIndex((s) => s.id === sectionId);
  const target = index + delta;
  if (index === -1 || target < 0 || target >= doc.sections.length) return false;
  const [section] = doc.sections.splice(index, 1);
  doc.sections.splice(target, 0, section!);
  return true;
}

/** The last section cannot be removed (a document needs at least one). */
export function removeSection(doc: DesignDocument, sectionId: string): boolean {
  if (doc.sections.length <= 1) return false;
  const index = doc.sections.findIndex((s) => s.id === sectionId);
  if (index === -1) return false;
  doc.sections.splice(index, 1);
  return true;
}
