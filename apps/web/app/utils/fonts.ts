/** Font families offered in the editor (all on Google Fonts). Theme fonts are always included. */
export const FONT_CHOICES = [
  'Playfair Display',
  'Cormorant Garamond',
  'Cinzel',
  'Lora',
  'Lato',
  'Montserrat',
  'Poppins',
  'Josefin Sans',
  'Great Vibes',
  'Parisienne',
  'Allura',
  'Dancing Script',
] as const;

/**
 * Styles each offered family really has on Google Fonts. Asking for a weight a family lacks makes
 * Google reject the whole stylesheet, so unknown families are requested without axes.
 */
const FONT_AXES: Record<string, string> = {
  'Playfair Display': 'ital,wght@0,400;0,600;0,700;1,400',
  'Cormorant Garamond': 'ital,wght@0,400;0,600;0,700;1,400',
  Cinzel: 'wght@400;600;700',
  Lora: 'ital,wght@0,400;0,600;0,700;1,400',
  Lato: 'ital,wght@0,300;0,400;0,700;1,400',
  Montserrat: 'ital,wght@0,300;0,400;0,600;0,700;1,400',
  Poppins: 'ital,wght@0,300;0,400;0,600;0,700;1,400',
  'Josefin Sans': 'ital,wght@0,300;0,400;0,600;0,700;1,400',
  'Dancing Script': 'wght@400;600;700',
};

/** One Google Fonts stylesheet URL for several families (used in <head> by the renderer). */
export function googleFontsHref(families: Iterable<string>): string | null {
  const params = [...new Set(families)]
    .filter((f) => f && !f.startsWith('$'))
    .sort()
    .map((family) => {
      const name = encodeURIComponent(family).replace(/%20/g, '+');
      const axes = FONT_AXES[family];
      return `family=${name}${axes ? `:${axes}` : ''}`;
    });
  return params.length ? `https://fonts.googleapis.com/css2?${params.join('&')}&display=swap` : null;
}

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
  // Ask for regular + bold + italic; script fonts only have 400, in which case Google answers 400
  // for the whole request and we fall back to the plain family.
  const ok =
    (await addStylesheet(`https://fonts.googleapis.com/css2?family=${name}:ital,wght@0,400;0,600;0,700;1,400&display=swap`)) ||
    (await addStylesheet(`https://fonts.googleapis.com/css2?family=${name}&display=swap`));
  if (ok) {
    await Promise.allSettled([
      document.fonts.load(`400 16px "${family}"`),
      document.fonts.load(`700 16px "${family}"`),
    ]);
  }
}

/**
 * Loads Google Fonts once per family. Resolves when all requested fonts are usable (or failed),
 * so the canvas can measure text with the real font.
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
