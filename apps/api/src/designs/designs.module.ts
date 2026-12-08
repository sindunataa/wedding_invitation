import { Module } from '@nestjs/common';
import { TemplatesModule } from '../templates/templates.module';
import { WeddingsModule } from '../weddings/weddings.module';
import { DesignsController } from './designs.controller';
import { DesignsRepository } from './designs.repository';
import { DesignsService } from './designs.service';

@Module({
  imports: [WeddingsModule, TemplatesModule],
  controllers: [DesignsController],
  providers: [DesignsService, DesignsRepository],
  exports: [DesignsService],
})
export class DesignsModule {}
