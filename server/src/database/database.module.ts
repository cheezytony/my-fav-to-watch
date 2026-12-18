import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfigService } from '../config/app-config.service.js';
import { databaseOptions } from './database-options.js';

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        ...databaseOptions({
          url: config.get('DATABASE_URL') ?? '',
          ssl: config.get('DATABASE_SSL'),
          poolMax: config.get('DATABASE_POOL_MAX'),
        }),
        // A cold serverless instance should fail fast rather than hang the request.
        retryAttempts: 1,
        retryDelay: 500,
      }),
    }),
  ],
})
export class DatabaseModule {}
