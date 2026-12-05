import { Global, Module } from '@nestjs/common';
import { PlansRepository } from './plans.repository';
import { PlansService } from './plans.service';

/** Plan limits, used by weddings, designs, wishes, check-in and billing. */
@Global()
@Module({
  providers: [PlansService, PlansRepository],
  exports: [PlansService],
})
export class PlansModule {}
