import type { DesignDocument } from './document';
import type { DesignElement } from './elements';
import type { DesignSection } from './section';

/**
 * Helpers for drawing a Design JSON document as HTML/CSS (the public invitation and previews).
 *
 * Every length is expressed in `cqw` of the invitation column (container query width), so the
 * whole design scales with the screen exactly like the editor scales the canvas: 1080 design
 * units = 100cqw.
 */

const round4 = (n: number) => Math.round(n * 10_000) / 10_000;

/** Design units -> CSS length relative to the invitation width. */
export function cqw(units: number, canvasWidth: number): string {
  return `${round4((units / canvasWidth) * 100)}cqw`;
}

export interface ElementBoxStyle {
  left: string;
  top: string;
  width: string;
  height: string;
  /** Rotation around the centre, like the editor. */
  transform?: string;
}

export function elementBoxStyle(
  el: Pick<DesignElement, 'x' | 'y' | 'width' | 'height' | 'rotation'>,
  canvasWidth: number,
): ElementBoxStyle {
  const style: ElementBoxStyle = {
    left: cqw(el.x, canvasWidth),
    top: cqw(el.y, canvasWidth),
    width: cqw(el.width, canvasWidth),
    height: cqw(el.height, canvasWidth),
  };
  if (el.rotation) {
    style.transform = `rotate(${el.rotation}deg)`;
  }
  return style;
}

/** Sections and elements a guest can see (hidden ones are dropped). */
export function visibleSections(doc: DesignDocument): DesignSection[] {
  return doc.sections
    .filter((section) => !section.hidden)
    .map((section) => ({ ...section, elements: section.elements.filter((e) => !e.hidden) }));
}

/** Font families a document needs, resolved through the theme. */
export function usedFontFamilies(doc: DesignDocument): string[] {
  const families = new Set<string>();
  for (const section of doc.sections) {
    if (section.hidden) continue;
    for (const element of section.elements) {
      if ((element.type !== 'text' && element.type !== 'widget') || element.hidden) continue;
      const font = element.style.fontFamily;
      families.add(font.startsWith('$') ? doc.theme.fonts[font.slice(1) as keyof DesignDocument['theme']['fonts']] : font);
    }
  }
  return [...families].sort();
}

/** Ids of uploaded assets (`asset:<id>`) used by images and section backgrounds, without duplicates. */
export function collectAssetIds(doc: DesignDocument): string[] {
  const ids = new Set<string>();
  const add = (src: string | undefined) => {
    if (src?.startsWith('asset:')) ids.add(src.slice('asset:'.length));
  };
  add(doc.presentation?.sideMedia);
  for (const section of doc.sections) {
    add(section.background.image);
    add(section.background.video);
    for (const element of section.elements) {
      if (element.type === 'image') add(element.src);
      if (element.type === 'widget') {
        if (element.widget.kind === 'gallery') element.widget.images.forEach(add);
        if (element.widget.kind === 'music') add(element.widget.src);
      }
    }
  }
  return [...ids];
}
