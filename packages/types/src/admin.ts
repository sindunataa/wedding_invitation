import type { OrderDto, OrderStatus } from './billing';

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
