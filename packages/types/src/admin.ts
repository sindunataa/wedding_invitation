import { z } from 'zod';
import type { OrderDto, OrderStatus } from './billing';
import type { TemplateSummaryDto } from './template';

/** GET /admin/orders?status=&q=&page= (admins only: ADMIN_EMAILS). */
export interface AdminOrderDto extends OrderDto {
  buyer: { name: string; email: string } | null;
  wedding: { id: string; title: string; slug: string } | null;
  providerTransactionId: string | null;
}

export interface AdminOrdersResponse {
  orders: AdminOrderDto[];
  /** Orders matching the filter (all pages). */
  total: number;
  pageSize: number;
  summary: {
    /** Paid this calendar month (WIB). */
    paidThisMonth: { count: number; amount: number };
    pending: number;
  };
}

export const ADMIN_ORDERS_PAGE_SIZE = 50;

export interface AdminOrdersQuery {
  status?: OrderStatus;
  /** Order code, buyer email or wedding title (part of it). */
  q?: string;
  /** 1-based. */
  page?: number;
}

/** GET /admin/templates: every built-in template, active or not, in gallery order. */
export interface AdminTemplateDto extends Omit<TemplateSummaryDto, 'favorite'> {
  /** Shown in the gallery and can be applied. */
  isActive: boolean;
  /** Designs currently based on this template (they keep working when it is switched off). */
  designCount: number;
  /** Last change by an admin; null = never changed (active by default). */
  updatedAt: string | null;
}

export interface AdminTemplatesResponse {
  templates: AdminTemplateDto[];
}

/** PUT /admin/templates/:templateId */
export const setTemplateActiveSchema = z.object({
  isActive: z.boolean({ error: 'Status aktif wajib diisi' }),
});
export type SetTemplateActiveInput = z.output<typeof setTemplateActiveSchema>;
