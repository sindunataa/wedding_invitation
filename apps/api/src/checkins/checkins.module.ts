import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DesignsModule } from '../designs/designs.module';
import { WeddingsModule } from '../weddings/weddings.module';
import { CheckinEvents } from './checkin-events';
import { CheckinPassController, CheckinsController, ScreenController, UsherController } from './checkins.controller';
import { CheckinsRepository } from './checkins.repository';
import { CheckinsService } from './checkins.service';
import { LiveGateway } from './live.gateway';
import { UsherCookieService, UsherGuard } from './usher-session';

@Module({
  imports: [WeddingsModule, AuthModule, DesignsModule],
  controllers: [CheckinsController, UsherController, ScreenController, CheckinPassController],
  providers: [CheckinsService, CheckinsRepository, CheckinEvents, UsherCookieService, UsherGuard, LiveGateway],
})
export class CheckinsModule {}
