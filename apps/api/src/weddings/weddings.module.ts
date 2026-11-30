import { Module } from '@nestjs/common';
import { WeddingsController } from './weddings.controller';
import { WeddingsRepository } from './weddings.repository';
import { WeddingsService } from './weddings.service';

@Module({
  controllers: [WeddingsController],
  providers: [WeddingsService, WeddingsRepository],
  exports: [WeddingsService],
})
export class WeddingsModule {}
