import { type CanActivate, createParamDecorator, type ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { UnauthorizedException } from '../common/errors/app-exceptions.js';
import { TokensService } from './tokens.service.js';

type AuthedRequest = Request & { userId?: string | null };

const OPTIONAL_AUTH = 'auth:optional';

/** Lets a route answer without a token too, such as a public playlist. A bad token is still refused. */
export const OptionalAuth = (): MethodDecorator => SetMetadata(OPTIONAL_AUTH, true);

/** Reads the bearer token and puts its user id on the request. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly tokens: TokensService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const header = request.headers.authorization;
    const token =
      typeof header === 'string' && /^Bearer\s+\S+$/i.test(header) ? header.replace(/^Bearer\s+/i, '') : null;

    if (!token) {
      if (this.reflector.get<boolean>(OPTIONAL_AUTH, context.getHandler())) {
        request.userId = null;

        return true;
      }

      throw new UnauthorizedException();
    }

    request.userId = await this.tokens.verifyAccess(token);

    return true;
  }
}

/** The signed-in user's id, on a route the guard protects. */
export const UserId = createParamDecorator((_data: unknown, context: ExecutionContext): string => {
  const userId = context.switchToHttp().getRequest<AuthedRequest>().userId;

  if (!userId) {
    throw new UnauthorizedException();
  }

  return userId;
});

/** Who is looking, on an @OptionalAuth route: a user id, or null for a visitor. */
export const ViewerId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string | null =>
    context.switchToHttp().getRequest<AuthedRequest>().userId ?? null,
);
