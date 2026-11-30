import { Module } from '@nestjs/common';
import { PublicWeddingsController } from './public-weddings.controller';
import { WeddingsController } from './weddings.controller';
import { WeddingsRepository } from './weddings.repository';
import { WeddingsService } from './weddings.service';

@Module({
  controllers: [WeddingsController, PublicWeddingsController],
  providers: [WeddingsService, WeddingsRepository],
  exports: [WeddingsService],
})
export class WeddingsModule {}
