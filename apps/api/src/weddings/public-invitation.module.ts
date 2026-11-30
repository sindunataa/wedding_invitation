import { Module } from '@nestjs/common';
import { DesignsModule } from '../designs/designs.module';
import { PublicWeddingsController } from './public-weddings.controller';
import { WeddingsModule } from './weddings.module';

/** Public invitation endpoints (no login). */
@Module({
  imports: [WeddingsModule, DesignsModule],
  controllers: [PublicWeddingsController],
})
export class PublicInvitationModule {}
