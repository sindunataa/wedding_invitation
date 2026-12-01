import { Module } from '@nestjs/common';
import { DesignsModule } from '../designs/designs.module';
import { WeddingsModule } from '../weddings/weddings.module';
import { AssetsController } from './assets.controller';
import { AssetsRepository } from './assets.repository';
import { AssetsService } from './assets.service';

@Module({
  imports: [WeddingsModule, DesignsModule],
  controllers: [AssetsController],
  providers: [AssetsService, AssetsRepository],
  exports: [AssetsService],
})
export class AssetsModule {}
