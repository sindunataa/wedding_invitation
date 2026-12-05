import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  type BillingResponse,
  type CheckoutInput,
  checkoutSchema,
  type CheckoutResponse,
  type OrderResponse,
} from '@wedding/types';
import type { AuthContext } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { Public } from '../common/public.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { BillingService } from './billing.service';

const idPipe = new ParseUUIDPipe();

@Controller('weddings/:id')
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get('billing')
  getBilling(@CurrentAuth() auth: AuthContext, @Param('id', idPipe) id: string): Promise<BillingResponse> {
    return this.billing.getBilling(id, auth.user.id);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('checkout')
  checkout(
    @CurrentAuth() auth: AuthContext,
    @Param('id', idPipe) id: string,
    @Body(new ZodValidationPipe(checkoutSchema)) body: CheckoutInput,
  ): Promise<CheckoutResponse> {
    return this.billing.checkout(id, auth.user, body);
  }
}

@Controller('orders')
export class OrdersController {
  constructor(private readonly billing: BillingService) {}

  @Get(':code')
  async get(@CurrentAuth() auth: AuthContext, @Param('code') code: string): Promise<OrderResponse> {
    return { order: await this.billing.getOrder(code.slice(0, 40), auth.user.id) };
  }
}

/** Called by the payment gateway, not by people: no session, the signature is the check. */
@Public()
@Controller('payments')
export class PaymentNotificationsController {
  constructor(private readonly billing: BillingService) {}

  @HttpCode(HttpStatus.OK)
  @Post('midtrans/notification')
  async midtrans(@Body() body: unknown): Promise<{ ok: true }> {
    await this.billing.handleNotification(body);
    return { ok: true };
  }
}
