import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { AuthGuard, OptionalAuth, UserId, ViewerId } from '../auth/auth.guard.js';
import { type Envelope, ok } from '../common/envelope.js';
import type { PublicUserView } from '../users/user.view.js';
import { type PublicProfileView, PeopleService } from './people.service.js';

@Controller()
@UseGuards(AuthGuard)
export class PeopleController {
  constructor(private readonly people: PeopleService) {}

  @Get('users/:handle')
  @OptionalAuth()
  async profile(
    @ViewerId() viewerId: string | null,
    @Param('handle') handle: string,
  ): Promise<Envelope<PublicProfileView, null>> {
    return ok(await this.people.profile(handle.slice(0, 40), viewerId), null);
  }

  @Get('people')
  async list(@UserId() userId: string): Promise<Envelope<PublicUserView[], null>> {
    return ok(await this.people.list(userId), null);
  }
}
