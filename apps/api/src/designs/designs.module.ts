import { Module } from '@nestjs/common';
import { WeddingsModule } from '../weddings/weddings.module';
import { DesignsController } from './designs.controller';
import { DesignsRepository } from './designs.repository';
import { DesignsService } from './designs.service';

@Module({
  imports: [WeddingsModule],
  controllers: [DesignsController],
  providers: [DesignsService, DesignsRepository],
  exports: [DesignsService],
})
export class DesignsModule {}
