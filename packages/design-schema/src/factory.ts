import { DEFAULT_CANVAS_WIDTH, DESIGN_SCHEMA_VERSION, type DesignDocument } from './document';
import type { Theme } from './theme';

export const DEFAULT_THEME: Theme = {
  colors: {
    primary: '#8B7355',
    secondary: '#C9B79C',
    accent: '#B08D57',
    background: '#FBF8F3',
    surface: '#FFFFFF',
    text: '#3E3427',
    muted: '#8A8178',
  },
  fonts: {
    heading: 'Playfair Display',
    body: 'Lato',
    script: 'Great Vibes',
  },
};

/** A minimal valid document: one empty cover section using the default theme. */
export function createEmptyDesign(theme: Theme = DEFAULT_THEME): DesignDocument {
  return {
    version: DESIGN_SCHEMA_VERSION,
    canvas: { width: DEFAULT_CANVAS_WIDTH },
    theme: { colors: { ...theme.colors }, fonts: { ...theme.fonts } },
    sections: [
      {
        id: 'cover',
        kind: 'cover',
        height: 1920,
        background: { color: '$background', imageFit: 'cover' },
        hidden: false,
        elements: [],
      },
    ],
  };
}
