import { Module } from '@nestjs/common';
import { TemplateFavoritesRepository } from './template-favorites.repository';
import { TemplateSettingsRepository } from './template-settings.repository';
import { TemplatesController } from './templates.controller';
import { TemplatesService } from './templates.service';

@Module({
  controllers: [TemplatesController],
  providers: [TemplatesService, TemplateFavoritesRepository, TemplateSettingsRepository],
  exports: [TemplateSettingsRepository],
})
export class TemplatesModule {}
