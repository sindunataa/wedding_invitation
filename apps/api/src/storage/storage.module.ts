import { Global, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env';
import { LocalStorage } from './local.storage';
import { S3Storage } from './s3.storage';
import { STORAGE, type Storage } from './storage';

@Global()
@Module({
  providers: [
    {
      provide: STORAGE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): Storage => {
        const publicBaseUrl = config.get('ASSET_PUBLIC_URL', { infer: true });
        if (config.get('STORAGE_DRIVER', { infer: true }) === 's3') {
          return new S3Storage({
            endpoint: config.get('S3_ENDPOINT', { infer: true })!,
            region: config.get('S3_REGION', { infer: true }),
            bucket: config.get('S3_BUCKET', { infer: true })!,
            accessKeyId: config.get('S3_ACCESS_KEY_ID', { infer: true })!,
            secretAccessKey: config.get('S3_SECRET_ACCESS_KEY', { infer: true })!,
            publicBaseUrl,
          });
        }
        const storage = new LocalStorage(config.get('STORAGE_LOCAL_DIR', { infer: true }), publicBaseUrl);
        new Logger('Storage').log(`Local storage in ${storage.root}, served at ${publicBaseUrl}`);
        return storage;
      },
    },
  ],
  exports: [STORAGE],
})
export class StorageModule {}
