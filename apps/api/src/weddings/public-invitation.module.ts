import { Module } from '@nestjs/common';
import { AssetsModule } from '../assets/assets.module';
import { DesignsModule } from '../designs/designs.module';
import { InvitationPresenter, PublicPreviewsController, PublicWeddingsController } from './public-weddings.controller';
import { WeddingsModule } from './weddings.module';

/** Public invitation endpoints (no login). */
@Module({
  imports: [WeddingsModule, DesignsModule, AssetsModule],
  controllers: [PublicWeddingsController, PublicPreviewsController],
  providers: [InvitationPresenter],
})
export class PublicInvitationModule {}
