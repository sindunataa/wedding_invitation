import { type DesignDocument, type DesignElement, type DesignSection, type Presentation, presentationOf } from '@wedding/design-schema';
import { buildTemplateDocument, findVariant, TEMPLATES } from './registry';
import type { TemplateDefinition } from './types';

export interface ApplyTemplateOptions {
  /**
   * Keep what the couple added (default true):
   * - same template, other colour variant: only the theme changes, nothing else;
   * - other template: sections the template does not have (gallery, RSVP, gift, …, the couple's
   *   custom ones, but not the old template's own custom pages) are kept before the closing section, and widgets inside replaced sections move to the
   *   new section of the same kind. When that section already has a widget of the same kind
   *   (a template that ships its own gallery, music, …), the template's widget takes over the
   *   couple's content (photos, song, accounts, story) and keeps its own place and style.
   * false = replace the whole design with the template.
   */
  keepContent?: boolean;
}

export interface ApplyTemplateResult {
  document: DesignDocument;
  /** What survived the switch, for the confirmation message. */
  kept: { sections: number; widgets: number };
  /** Same template, only the colour variant changed. */
  themeOnly: boolean;
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** Element ids of every built-in template (to recognise designs saved before `source` existed). */
const TEMPLATE_ELEMENT_IDS = new Map(
  TEMPLATES.map((t) => [t.id, new Set(t.sections.flatMap((s) => (s.elements ?? []).map((e) => e.id)))]),
);

/**
 * The template a design is based on: its `source`, or (for older designs) the template whose
 * element ids make up at least half of the design's template-looking elements.
 */
export function detectTemplate(doc: DesignDocument): TemplateDefinition | undefined {
  if (doc.source) return TEMPLATES.find((t) => t.id === doc.source!.templateId);
  const ids = new Set(doc.sections.flatMap((s) => s.elements.map((e) => e.id)));
  let best: { template: TemplateDefinition; share: number } | undefined;
  for (const template of TEMPLATES) {
    const own = TEMPLATE_ELEMENT_IDS.get(template.id)!;
    const share = [...own].filter((id) => ids.has(id)).length / own.size;
    if (share >= 0.5 && (!best || share > best.share)) best = { template, share };
  }
  return best?.template;
}

/** Makes ids unique against `taken` (and adds them), renaming with a suffix when needed. */
function uniqueId(id: string, taken: Set<string>): string {
  let candidate = id;
  for (let n = 2; taken.has(candidate); n++) candidate = `${id}-${n}`;
  taken.add(candidate);
  return candidate;
}

/** Applies a template (in one colour variant) to the current design. */
export function applyTemplateTo(
  current: DesignDocument | null,
  template: TemplateDefinition,
  variantId: string | null | undefined,
  options: ApplyTemplateOptions = {},
): ApplyTemplateResult {
  const variant = findVariant(template, variantId) ?? template.variants[0]!;
  const keepContent = options.keepContent ?? true;
  const source = { templateId: template.id, variantId: variant.id };

  // Same template, other colours: swap the theme, keep every section, photo and widget.
  if (keepContent && current && detectTemplate(current)?.id === template.id) {
    const document = clone(current);
    document.theme = clone(variant.theme);
    document.source = source;
    return { document, kept: { sections: document.sections.length, widgets: 0 }, themeOnly: true };
  }

  const next = buildTemplateDocument(template, variant.id);
  // The couple's opening screen choice is a setting, not template content.
  if (current?.opening) next.opening = clone(current.opening);
  // Presentation follows the new template, unless the couple changed it from their old template's.
  if (current?.presentation) {
    const before = detectTemplate(current);
    const own = JSON.stringify(presentationOf(current));
    const templateDefault = JSON.stringify(presentationOf({ presentation: before?.presentation as Presentation | undefined }));
    if (own !== templateDefault) next.presentation = clone(current.presentation);
  }
  if (!keepContent || !current) {
    return { document: next, kept: { sections: 0, widgets: 0 }, themeOnly: false };
  }

  const templateKinds = new Set(next.sections.map((s) => s.kind));
  // The old template's own free-form pages (a second couple page, ...): the new template brings its
  // own, so only the couple's custom sections are kept.
  const oldTemplateSections = new Set(detectTemplate(current)?.sections.map((s) => s.id) ?? []);
  const taken = new Set(next.sections.flatMap((s) => [s.id, ...s.elements.map((e) => e.id)]));
  const keptSections: DesignSection[] = [];
  let movedWidgets = 0;
  /** Template widgets that already received the couple's content. */
  const filled = new Set<string>();

  for (const old of current.sections) {
    // A section kind the template does not have (or a free-form one): keep it whole.
    if (old.kind === 'custom' && oldTemplateSections.has(old.id)) continue;
    if (old.kind === 'custom' || !templateKinds.has(old.kind)) {
      const section = clone(old);
      section.id = uniqueId(section.id, taken);
      section.elements = section.elements.map((e) => ({ ...e, id: uniqueId(e.id, taken) }));
      keptSections.push(section);
      continue;
    }
    // Replaced by the template's own section of that kind; its widgets move along.
    const widgets = old.elements.filter((e): e is Extract<DesignElement, { type: 'widget' }> => e.type === 'widget');
    if (!widgets.length) continue;
    const target = next.sections.find((s) => s.kind === old.kind)!;
    for (const w of widgets) {
      const twin = target.elements.find(
        (e): e is Extract<DesignElement, { type: 'widget' }> =>
          e.type === 'widget' && e.widget.kind === w.widget.kind && !filled.has(e.id),
      );
      if (twin) {
        twin.widget = clone(w.widget);
        filled.add(twin.id);
        movedWidgets++;
        continue;
      }
      const moved = clone(w);
      moved.id = uniqueId(moved.id, taken);
      if (moved.y + moved.height > target.height) {
        // Keep it inside the (possibly shorter) new section.
        moved.y = Math.max(0, target.height - moved.height - 40);
        if (moved.height + 80 > target.height) target.height = Math.min(20_000, moved.height + 80);
      }
      target.elements.push(moved);
      movedWidgets++;
    }
  }

  const closing = next.sections.findIndex((s) => s.kind === 'closing');
  next.sections.splice(closing === -1 ? next.sections.length : closing, 0, ...keptSections);
  return { document: next, kept: { sections: keptSections.length, widgets: movedWidgets }, themeOnly: false };
}
