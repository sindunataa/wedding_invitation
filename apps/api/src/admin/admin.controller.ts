import { Body, Controller, Get, NotFoundException, Param, Put, Query, UseGuards } from '@nestjs/common';
import { findTemplate, TEMPLATES, type TemplateDefinition } from '@wedding/templates';
import {
  ADMIN_ORDERS_PAGE_SIZE,
  type AdminOrdersResponse,
  type AdminTemplateDto,
  type AdminTemplatesResponse,
  ORDER_STATUSES,
  type OrderStatus,
  type SetTemplateActiveInput,
  setTemplateActiveSchema,
} from '@wedding/types';
import type { AuthContext } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { toOrderDto } from '../billing/billing.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { TemplateSettingRecord } from '../database/schema';
import { TemplateSettingsRepository } from '../templates/template-settings.repository';
import { toSummary } from '../templates/templates.service';
import { AdminGuard } from './admin.guard';
import { AdminRepository } from './admin.repository';

function toAdminTemplate(template: TemplateDefinition, setting: TemplateSettingRecord | undefined, designCount: number): AdminTemplateDto {
  const { favorite: _favorite, ...summary } = toSummary(template, false);
  return {
    ...summary,
    isActive: setting?.isActive ?? true,
    designCount,
    updatedAt: setting?.updatedAt.toISOString() ?? null,
  };
}

/**
 * Back office: every order, for support and bookkeeping (refunds are made in the Midtrans
 * dashboard), and switching built-in templates on or off.
 */
@UseGuards(AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly repo: AdminRepository,
    private readonly templateSettings: TemplateSettingsRepository,
  ) {}

  @Get('orders')
  async orders(
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
  ): Promise<AdminOrdersResponse> {
    const filter = {
      status: ORDER_STATUSES.includes(status as OrderStatus) ? (status as OrderStatus) : undefined,
      q: q?.trim().slice(0, 100) || undefined,
    };
    const pageNumber = Math.max(1, Math.min(1000, Number.parseInt(page ?? '1', 10) || 1));
    const [{ rows, total }, summary] = await Promise.all([
      this.repo.listOrders(filter, ADMIN_ORDERS_PAGE_SIZE, (pageNumber - 1) * ADMIN_ORDERS_PAGE_SIZE),
      this.repo.summary(),
    ]);
    return {
      orders: rows.map((r) => ({
        ...toOrderDto(r.order),
        providerTransactionId: r.order.providerTransactionId,
        buyer: r.buyerEmail ? { name: r.buyerName ?? '', email: r.buyerEmail } : null,
        wedding: r.order.weddingId && r.weddingSlug
          ? { id: r.order.weddingId, title: r.weddingTitle ?? '', slug: r.weddingSlug }
          : null,
      })),
      total,
      pageSize: ADMIN_ORDERS_PAGE_SIZE,
      summary: {
        paidThisMonth: { count: summary.paidCount, amount: summary.paidAmount },
        pending: summary.pending,
      },
    };
  }

  @Get('templates')
  async templates(): Promise<AdminTemplatesResponse> {
    const [settings, counts] = await Promise.all([this.templateSettings.list(), this.repo.designCountsByTemplate()]);
    const byId = new Map(settings.map((s) => [s.templateId, s]));
    return { templates: TEMPLATES.map((t) => toAdminTemplate(t, byId.get(t.id), counts.get(t.id) ?? 0)) };
  }

  @Put('templates/:templateId')
  async setTemplateActive(
    @CurrentAuth() auth: AuthContext,
    @Param('templateId') templateId: string,
    @Body(new ZodValidationPipe(setTemplateActiveSchema)) body: SetTemplateActiveInput,
  ): Promise<AdminTemplateDto> {
    const template = findTemplate(templateId);
    if (!template) throw new NotFoundException('Template tidak ditemukan');
    const [setting, counts] = await Promise.all([
      this.templateSettings.setActive(template.id, body.isActive, auth.user.id),
      this.repo.designCountsByTemplate(),
    ]);
    return toAdminTemplate(template, setting, counts.get(template.id) ?? 0);
  }
}
