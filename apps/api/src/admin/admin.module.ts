import { Module } from '@nestjs/common';
import { TemplatesModule } from '../templates/templates.module';
import { AdminController } from './admin.controller';
import { AdminGuard } from './admin.guard';
import { AdminRepository } from './admin.repository';

@Module({
  imports: [TemplatesModule],
  controllers: [AdminController],
  providers: [AdminRepository, AdminGuard],
})
export class AdminModule {}
