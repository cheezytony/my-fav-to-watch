import 'reflect-metadata';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { NestFactory } from '@nestjs/core';
import type { Express } from 'express';
import { AppModule } from './app.module.js';
import { configureApp } from './bootstrap.js';

let server: Promise<Express> | undefined;

const createServer = async (): Promise<Express> => {
  const app = await NestFactory.create(AppModule.forRoot(), { bufferLogs: true });

  configureApp(app);
  await app.init();

  return app.getHttpAdapter().getInstance() as Express;
};

/** Vercel function entry: boots Nest once per instance and reuses it for every request. */
export const handler = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
  server ??= createServer().catch((error: unknown) => {
    server = undefined;
    throw error;
  });

  const express = await server;

  express(req as Parameters<Express>[0], res as Parameters<Express>[1]);
};
