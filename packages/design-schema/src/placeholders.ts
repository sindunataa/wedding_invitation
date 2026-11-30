/**
 * Text placeholders: "{{couple.groom.name}}" is replaced with wedding data at render time.
 * Paths are dotted keys into a plain data object.
 */
const PLACEHOLDER_PATTERN = /\{\{\s*([A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*)\s*\}\}/g;

export type PlaceholderData = { readonly [key: string]: unknown };

export interface ResolvePlaceholderOptions {
  /**
   * What to do with a placeholder whose path has no value:
   * - "keep" leaves "{{path}}" visible (useful in the editor)
   * - "empty" removes it (public invitation)
   */
  missing?: 'keep' | 'empty';
}

/** Lists the distinct placeholder paths used in a text, in order of first appearance. */
export function extractPlaceholders(text: string): string[] {
  const paths = new Set<string>();
  for (const match of text.matchAll(PLACEHOLDER_PATTERN)) {
    paths.add(match[1] as string);
  }
  return [...paths];
}

function lookup(data: PlaceholderData, path: string): unknown {
  let current: unknown = data;
  for (const key of path.split('.')) {
    if (current === null || typeof current !== 'object' || !Object.hasOwn(current, key)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

/** Replaces placeholders with values from `data`. Only strings and finite numbers are inserted. */
export function resolvePlaceholders(
  text: string,
  data: PlaceholderData,
  options: ResolvePlaceholderOptions = {},
): string {
  const missing = options.missing ?? 'empty';
  return text.replace(PLACEHOLDER_PATTERN, (whole, path: string) => {
    const value = lookup(data, path);
    if (typeof value === 'string') return value;
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    return missing === 'keep' ? whole : '';
  });
}
