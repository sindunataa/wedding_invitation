import { NotFoundException } from '@nestjs/common';
import { TEMPLATES } from '@wedding/templates';
import { describe, expect, it } from 'vitest';
import { TemplatesService } from '../src/templates/templates.service';

class FakeFavorites {
  rows = new Set<string>();
  async listIds(userId: string) {
    return new Set([...this.rows].filter((k) => k.startsWith(`${userId}:`)).map((k) => k.split(':')[1]!));
  }
  async add(userId: string, id: string) {
    this.rows.add(`${userId}:${id}`);
  }
  async remove(userId: string, id: string) {
    this.rows.delete(`${userId}:${id}`);
  }
}

class FakeSettings {
  inactive = new Set<string>();
  async inactiveIds() {
    return new Set(this.inactive);
  }
  async isActive(id: string) {
    return !this.inactive.has(id);
  }
}

const setup = (settings = new FakeSettings()) => new TemplatesService(new FakeFavorites() as any, settings as any);

describe('TemplatesService', () => {
  it('lists every template with categories and a one-section preview', async () => {
    const res = await setup().list('u1', {});
    expect(res.templates.map((t) => t.id)).toEqual(TEMPLATES.map((t) => t.id));
    expect(res.categories.map((c) => c.id)).toEqual(['jawa', 'brutalism', 'minimalis', 'tipografi', 'taman', 'klasik', 'etnik', 'islami', 'boho', 'retro', 'sinematik', 'editorial']);
    for (const t of res.templates) {
      expect(t.preview.sections).toHaveLength(1);
      expect(t.variants.length).toBeGreaterThanOrEqual(3);
      expect(t.favorite).toBe(false);
    }
    expect(res.templates[0]!.categoryLabel).toBe('Editorial minimalis');
  });

  it('filters by category, query and favourites (per user)', async () => {
    const service = setup();
    expect((await service.list('u1', { category: 'brutalism' })).templates.map((t) => t.id)).toEqual(['beton']);
    expect((await service.list('u1', { category: 'bukan-kategori' })).templates).toHaveLength(TEMPLATES.length);
    expect((await service.list('u1', { query: 'aksara' })).templates.map((t) => t.id)).toEqual(['sekar-jagad']);

    await service.setFavorite('u1', 'huruf', true);
    const fav = await service.list('u1', { favoritesOnly: true });
    expect(fav.templates.map((t) => [t.id, t.favorite])).toEqual([['huruf', true]]);
    expect((await service.list('u2', { favoritesOnly: true })).templates).toEqual([]);

    await service.setFavorite('u1', 'huruf', false);
    expect((await service.list('u1', { favoritesOnly: true })).templates).toEqual([]);
  });

  it('returns a full document in the requested variant (first variant when unknown)', async () => {
    const service = setup();
    const res = await service.get('u1', 'beton', 'kuning');
    expect(res.variantId).toBe('kuning');
    expect(res.document.theme.colors.background).toBe('#FFE600');
    expect(res.document.sections.length).toBeGreaterThan(1);
    expect((await service.get('u1', 'beton', 'tidak-ada')).variantId).toBe('monokrom');
  });

  it('hides templates the admin switched off, and 404s when one is opened', async () => {
    const settings = new FakeSettings();
    settings.inactive.add('beton');
    settings.inactive.add('huruf');
    const service = setup(settings);
    const ids = (await service.list('u1', {})).templates.map((t) => t.id);
    expect(ids).toEqual(TEMPLATES.map((t) => t.id).filter((id) => id !== 'beton' && id !== 'huruf'));
    expect((await service.list('u1', { category: 'brutalism' })).templates).toEqual([]);

    await service.setFavorite('u1', 'huruf', true);
    expect((await service.list('u1', { favoritesOnly: true })).templates).toEqual([]);
    await expect(service.get('u1', 'beton')).rejects.toThrow('Template ini sedang tidak tersedia');
    expect((await service.get('u1', 'sunyi')).template.id).toBe('sunyi');
  });

  it('404s for unknown templates', async () => {
    const service = setup();
    await expect(service.get('u1', 'nope')).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.setFavorite('u1', 'nope', true)).rejects.toBeInstanceOf(NotFoundException);
  });
});
