import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { BillingModule } from './billing/billing.module';
import { CheckinsModule } from './checkins/checkins.module';
import { validateEnv } from './config/env';
import { DatabaseModule } from './database/database.module';
import { AssetsModule } from './assets/assets.module';
import { DesignsModule } from './designs/designs.module';
import { GuestsModule } from './guests/guests.module';
import { HealthModule } from './health/health.module';
import { PlansModule } from './plans/plans.module';
import { WishesModule } from './wishes/wishes.module';
import { StorageModule } from './storage/storage.module';
import { UsersModule } from './users/users.module';
import { TemplatesModule } from './templates/templates.module';
import { PublicInvitationModule } from './weddings/public-invitation.module';
import { WeddingsModule } from './weddings/weddings.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      // Paths are relative to the working directory (apps/api when started through pnpm).
      envFilePath: ['.env', '../../.env'],
      validate: validateEnv,
    }),
    // Default rate limit per client IP; auth routes set stricter limits with @Throttle.
    // In-memory store: fine for one instance, move to Redis when the API is scaled out.
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 300 }]),
    DatabaseModule,
    PlansModule,
    StorageModule,
    HealthModule,
    UsersModule,
    AuthModule,
    WeddingsModule,
    DesignsModule,
    PublicInvitationModule,
    TemplatesModule,
    AssetsModule,
    WishesModule,
    GuestsModule,
    CheckinsModule,
    BillingModule,
    AdminModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
