import { NotFoundException } from '@nestjs/common';
import { TEMPLATES } from '@wedding/templates';
import { describe, expect, it } from 'vitest';
import { AdminController } from '../src/admin/admin.controller';
import type { TemplateSettingRecord } from '../src/database/schema';

class FakeTemplateSettings {
  rows = new Map<string, TemplateSettingRecord>();
  async list() {
    return [...this.rows.values()];
  }
  async setActive(templateId: string, isActive: boolean, updatedBy: string) {
    const row = { templateId, isActive, updatedBy, updatedAt: new Date('2026-12-08T03:00:00Z') };
    this.rows.set(templateId, row);
    return row;
  }
}

const setup = () => {
  const settings = new FakeTemplateSettings();
  const repo = { designCountsByTemplate: async () => new Map([['tajuk', 3]]) };
  return { settings, controller: new AdminController(repo as any, settings as any) };
};
const auth = { user: { id: 'admin-1' } } as any;

describe('AdminController templates', () => {
  it('lists every template, active by default, with how many designs use it', async () => {
    const { controller } = setup();
    const res = await controller.templates();
    expect(res.templates.map((t) => t.id)).toEqual(TEMPLATES.map((t) => t.id));
    const tajuk = res.templates.find((t) => t.id === 'tajuk')!;
    expect(tajuk).toMatchObject({ isActive: true, designCount: 3, updatedAt: null });
    expect(tajuk.preview.sections).toHaveLength(1);
    expect(tajuk).not.toHaveProperty('favorite');
  });

  it('switches a template off and on', async () => {
    const { controller, settings } = setup();
    const off = await controller.setTemplateActive(auth, 'beton', { isActive: false });
    expect(off).toMatchObject({ id: 'beton', isActive: false, designCount: 0, updatedAt: '2026-12-08T03:00:00.000Z' });
    expect(settings.rows.get('beton')).toMatchObject({ isActive: false, updatedBy: 'admin-1' });
    expect((await controller.templates()).templates.find((t) => t.id === 'beton')!.isActive).toBe(false);

    const on = await controller.setTemplateActive(auth, 'beton', { isActive: true });
    expect(on.isActive).toBe(true);
  });

  it('404s for unknown templates', async () => {
    const { controller } = setup();
    await expect(controller.setTemplateActive(auth, 'nope', { isActive: false })).rejects.toBeInstanceOf(NotFoundException);
  });
});
