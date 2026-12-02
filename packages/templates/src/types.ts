import type { DesignSectionInput, Theme } from '@wedding/design-schema';

export const TEMPLATE_CATEGORIES = [
  { id: 'jawa', label: 'Jawa' },
  { id: 'brutalism', label: 'Brutalism' },
  { id: 'minimalis', label: 'Minimalis' },
  { id: 'tipografi', label: 'Tipografi modern' },
  { id: 'taman', label: 'Taman & floral' },
  { id: 'klasik', label: 'Klasik & damask' },
  { id: 'etnik', label: 'Etnik & henna' },
  { id: 'islami', label: 'Islami' },
] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number]['id'];

/** A colour/font variant of a template ("Sogan", "Wulung", ...). */
export interface TemplateVariant {
  id: string;
  name: string;
  theme: Theme;
}

/**
 * A built-in template: sections written against theme tokens ($primary, $heading, ...) so every
 * variant only swaps the theme.
 */
export interface TemplateDefinition {
  id: string;
  name: string;
  category: TemplateCategory;
  description: string;
  tags: string[];
  variants: TemplateVariant[];
  sections: DesignSectionInput[];
}
