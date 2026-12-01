import { Module } from '@nestjs/common';
import { AssetsModule } from '../assets/assets.module';
import { DesignsModule } from '../designs/designs.module';
import { PublicWeddingsController } from './public-weddings.controller';
import { WeddingsModule } from './weddings.module';

/** Public invitation endpoints (no login). */
@Module({
  imports: [WeddingsModule, DesignsModule, AssetsModule],
  controllers: [PublicWeddingsController],
})
export class PublicInvitationModule {}
