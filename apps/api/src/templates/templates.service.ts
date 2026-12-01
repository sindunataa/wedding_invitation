import { Injectable, NotFoundException } from '@nestjs/common';
import {
  buildTemplateDocument,
  findTemplate,
  findVariant,
  searchTemplates,
  TEMPLATE_CATEGORIES,
  type TemplateCategory,
  type TemplateDefinition,
} from '@wedding/templates';
import type { TemplateDetailResponse, TemplateListResponse, TemplateSummaryDto } from '@wedding/types';
import { TemplateFavoritesRepository } from './template-favorites.repository';

const CATEGORY_IDS = new Set<string>(TEMPLATE_CATEGORIES.map((c) => c.id));

function toSummary(template: TemplateDefinition, favorite: boolean): TemplateSummaryDto {
  const full = buildTemplateDocument(template);
  return {
    id: template.id,
    name: template.name,
    category: template.category,
    categoryLabel: TEMPLATE_CATEGORIES.find((c) => c.id === template.category)?.label ?? template.category,
    description: template.description,
    tags: template.tags,
    variants: template.variants.map((v) => ({ id: v.id, name: v.name, theme: v.theme })),
    preview: { ...full, sections: full.sections.slice(0, 1) },
    favorite,
  };
}

@Injectable()
export class TemplatesService {
  constructor(private readonly favorites: TemplateFavoritesRepository) {}

  async list(
    userId: string,
    filter: { query?: string; category?: string; favoritesOnly?: boolean },
  ): Promise<TemplateListResponse> {
    const favoriteIds = await this.favorites.listIds(userId);
    const category = filter.category && CATEGORY_IDS.has(filter.category) ? (filter.category as TemplateCategory) : undefined;
    const templates = searchTemplates({ query: filter.query, category })
      .filter((t) => !filter.favoritesOnly || favoriteIds.has(t.id))
      .map((t) => toSummary(t, favoriteIds.has(t.id)));
    return { templates, categories: TEMPLATE_CATEGORIES.map((c) => ({ id: c.id, label: c.label })) };
  }

  async get(userId: string, templateId: string, variantId?: string): Promise<TemplateDetailResponse> {
    const template = this.require(templateId);
    const variant = findVariant(template, variantId) ?? template.variants[0]!;
    const favoriteIds = await this.favorites.listIds(userId);
    return {
      template: toSummary(template, favoriteIds.has(template.id)),
      variantId: variant.id,
      document: buildTemplateDocument(template, variant.id),
    };
  }

  async setFavorite(userId: string, templateId: string, favorite: boolean): Promise<void> {
    this.require(templateId);
    if (favorite) await this.favorites.add(userId, templateId);
    else await this.favorites.remove(userId, templateId);
  }

  private require(templateId: string): TemplateDefinition {
    const template = findTemplate(templateId);
    if (!template) throw new NotFoundException('Template tidak ditemukan');
    return template;
  }
}
