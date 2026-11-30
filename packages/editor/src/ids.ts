import type { DesignDocument } from '@wedding/design-schema';

/** Every section and element id in the document. */
export function collectIds(doc: DesignDocument): Set<string> {
  const ids = new Set<string>();
  for (const section of doc.sections) {
    ids.add(section.id);
    for (const element of section.elements) ids.add(element.id);
  }
  return ids;
}

const defaultRandom = () => Math.random().toString(36).slice(2, 8);

/** A short id like "text-k3j9x2" that is not in `taken` (and is added to it). */
export function createId(prefix: string, taken: Set<string>, random: () => string = defaultRandom): string {
  for (;;) {
    const id = `${prefix}-${random()}`;
    if (!taken.has(id)) {
      taken.add(id);
      return id;
    }
  }
}
