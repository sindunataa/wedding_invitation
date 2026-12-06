import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env';
import { ConsoleMailer } from './console-mailer';
import { MAILER, type Mailer } from './mailer';
import { SmtpMailer } from './smtp-mailer';

@Module({
  providers: [
    ConsoleMailer,
    {
      provide: MAILER,
      inject: [ConfigService, ConsoleMailer],
      useFactory: (config: ConfigService<Env, true>, fallback: ConsoleMailer): Mailer => {
        const url = config.get('SMTP_URL', { infer: true });
        return url ? new SmtpMailer(url, config.get('MAIL_FROM', { infer: true }), config.get('APP_NAME', { infer: true })) : fallback;
      },
    },
  ],
  exports: [MAILER],
})
export class MailModule {}
