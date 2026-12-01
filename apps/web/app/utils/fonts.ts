import { FONT_FAMILIES, googleFontHref } from '@wedding/design-schema';

/** Font families offered in the editor (see FONT_LIBRARY in @wedding/design-schema). */
export const FONT_CHOICES = FONT_FAMILIES;

const requested = new Map<string, Promise<void>>();

function addStylesheet(href: string): Promise<boolean> {
  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = () => resolve(true);
    link.onerror = () => {
      link.remove();
      resolve(false);
    };
    document.head.appendChild(link);
  });
}

async function loadOne(family: string): Promise<void> {
  const name = encodeURIComponent(family).replace(/%20/g, '+');
  // Library fonts are requested with their real styles; anything else (or a failed request)
  // falls back to the plain family.
  const ok =
    (await addStylesheet(googleFontHref(family))) ||
    (await addStylesheet(`https://fonts.googleapis.com/css2?family=${name}&display=swap`));
  if (ok) {
    await Promise.allSettled([
      document.fonts.load(`400 16px "${family}"`),
      document.fonts.load(`700 16px "${family}"`),
    ]);
  }
}

/**
 * Loads Google Fonts once per family in the browser. Resolves when all requested fonts are usable
 * (or failed), so the canvas can measure text with the real font.
 */
export function loadFonts(families: Iterable<string>): Promise<void> {
  const pending: Promise<void>[] = [];
  for (const family of families) {
    if (!family || family.startsWith('$')) continue;
    if (!requested.has(family)) requested.set(family, loadOne(family));
    pending.push(requested.get(family)!);
  }
  return Promise.all(pending).then(() => undefined);
}
