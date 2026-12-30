import { Injectable, type MiddlewareConsumer, Module, type NestMiddleware, type NestModule } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { AccountsUnavailableException } from '../common/errors/app-exceptions.js';

/** Every route that needs the database, so a deployment without one says why instead of 404. */
export const ACCOUNT_ROUTE_PREFIXES = [
  'auth',
  'me',
  'library',
  'playlists',
  'groups',
  'invites',
  'users',
  'people',
  'notifications',
  'reviews',
] as const;

const ACCOUNT_PATH = new RegExp(`^/api/v1/(${ACCOUNT_ROUTE_PREFIXES.join('|')})(/|$)`);

@Injectable()
class AccountsUnavailableMiddleware implements NestMiddleware {
  use(request: Request, _response: Response, next: NextFunction): void {
    next(ACCOUNT_PATH.test(request.originalUrl.split('?')[0] ?? '') ? new AccountsUnavailableException() : undefined);
  }
}

/** Stands in for the account modules when DATABASE_URL is not set: catalog search still works. */
@Module({})
export class AccountsUnavailableModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(AccountsUnavailableMiddleware).forRoutes('*');
  }
}
