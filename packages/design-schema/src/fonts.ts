/**
 * Fonts the editor offers and templates may use. All are on Google Fonts; `axes` lists the styles
 * each family really has (asking Google for a missing weight fails the request), `null` = regular
 * only.
 */
export const FONT_LIBRARY = {
  'Playfair Display': 'ital,wght@0,400;0,600;0,700;1,400',
  'Cormorant Garamond': 'ital,wght@0,300;0,400;0,600;0,700;1,400',
  Cinzel: 'wght@400;600;700',
  Lora: 'ital,wght@0,400;0,600;0,700;1,400',
  Fraunces: 'ital,wght@0,300;0,400;0,600;0,700;1,400',
  Lato: 'ital,wght@0,300;0,400;0,700;1,400',
  Montserrat: 'ital,wght@0,300;0,400;0,600;0,700;1,400',
  Poppins: 'ital,wght@0,300;0,400;0,600;0,700;1,400',
  'Josefin Sans': 'ital,wght@0,300;0,400;0,600;0,700;1,400',
  Jost: 'ital,wght@0,300;0,400;0,500;0,600;1,400',
  Inter: 'wght@300;400;600;700',
  'Space Grotesk': 'wght@300;400;500;700',
  'Space Mono': 'ital,wght@0,400;0,700;1,400',
  Syne: 'wght@400;600;700;800',
  'Inter Tight': 'ital,wght@0,300;0,400;0,500;0,700;0,800;0,900;1,400;1,500;1,700',
  'Bodoni Moda': 'ital,wght@0,400;0,500;0,700;1,400;1,500',
  'Instrument Serif': 'ital@0;1',
  Outfit: 'wght@300;400;500;700;800',
  'Archivo Black': null,
  Marcellus: null,
  'Great Vibes': null,
  Parisienne: null,
  Allura: null,
  'Dancing Script': 'wght@400;600;700',
  'Mrs Saint Delafield': null,
  Yellowtail: null,
  'Noto Sans Javanese': 'wght@400;700',
  Amiri: 'ital,wght@0,400;0,700;1,400',
} as const satisfies Record<string, string | null>;

export type LibraryFont = keyof typeof FONT_LIBRARY;
export const FONT_FAMILIES = Object.keys(FONT_LIBRARY) as LibraryFont[];

export function isLibraryFont(family: string): family is LibraryFont {
  return Object.hasOwn(FONT_LIBRARY, family);
}

/** Stylesheet URL for one family (one link per family, so one bad family cannot break the rest). */
export function googleFontHref(family: string): string {
  const name = encodeURIComponent(family).replace(/%20/g, '+');
  const axes = isLibraryFont(family) ? FONT_LIBRARY[family] : null;
  return `https://fonts.googleapis.com/css2?family=${name}${axes ? `:${axes}` : ''}&display=swap`;
}
