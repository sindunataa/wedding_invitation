import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env';
import { MailModule } from '../mail/mail.module';
import { BillingController, OrdersController, PaymentNotificationsController } from './billing.controller';
import { BillingRepository } from './billing.repository';
import { BillingService } from './billing.service';
import { MidtransGateway } from './midtrans.gateway';
import { PAYMENT_GATEWAY, type PaymentGateway } from './payment-gateway';

@Module({
  imports: [MailModule],
  controllers: [BillingController, OrdersController, PaymentNotificationsController],
  providers: [
    BillingService,
    BillingRepository,
    {
      provide: PAYMENT_GATEWAY,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): PaymentGateway =>
        new MidtransGateway({
          serverKey: config.get('MIDTRANS_SERVER_KEY', { infer: true }),
          signatureKey: config.get('MIDTRANS_SIGNATURE_KEY', { infer: true }),
          production: config.get('MIDTRANS_IS_PRODUCTION', { infer: true }),
        }),
    },
  ],
})
export class BillingModule {}
