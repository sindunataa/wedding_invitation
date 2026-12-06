import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ADMIN_ORDERS_PAGE_SIZE,
  type AdminOrdersResponse,
  ORDER_STATUSES,
  type OrderStatus,
} from '@wedding/types';
import { toOrderDto } from '../billing/billing.service';
import { AdminGuard } from './admin.guard';
import { AdminRepository } from './admin.repository';

/** Back office: every order, for support and bookkeeping. Refunds are made in the Midtrans dashboard. */
@UseGuards(AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly repo: AdminRepository) {}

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
}
