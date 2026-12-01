import { Module } from '@nestjs/common';
import { DesignsModule } from '../designs/designs.module';
import { WeddingsModule } from '../weddings/weddings.module';
import { GuestsController, PublicGuestsController } from './guests.controller';
import { GuestsRepository } from './guests.repository';
import { GuestsService } from './guests.service';

@Module({
  imports: [WeddingsModule, DesignsModule],
  controllers: [GuestsController, PublicGuestsController],
  providers: [GuestsService, GuestsRepository],
})
export class GuestsModule {}
