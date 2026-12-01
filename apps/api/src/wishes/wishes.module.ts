import { Module } from '@nestjs/common';
import { DesignsModule } from '../designs/designs.module';
import { WeddingsModule } from '../weddings/weddings.module';
import { PublicWishesController, WishesController } from './wishes.controller';
import { WishesRepository } from './wishes.repository';
import { WishesService } from './wishes.service';

@Module({
  imports: [WeddingsModule, DesignsModule],
  controllers: [PublicWishesController, WishesController],
  providers: [WishesService, WishesRepository],
})
export class WishesModule {}
