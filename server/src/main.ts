import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './bootstrap.js';
import { AppLogger } from './common/logging/app-logger.js';
import { AppConfigService } from './config/app-config.service.js';

const app = await NestFactory.create(AppModule.forRoot(), { bufferLogs: true });

configureApp(app);

const port = app.get(AppConfigService).get('PORT');

await app.listen(port);
app.get(AppLogger).log(`API listening on port ${port}`, 'Bootstrap');
