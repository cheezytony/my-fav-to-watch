import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { AuthGuard, OptionalAuth, UserId, ViewerId } from '../auth/auth.guard.js';
import { type Envelope, ok } from '../common/envelope.js';
import type { PublicUserView } from '../users/user.view.js';
import { FriendsService } from '../friends/friends.service.js';
import { type PublicProfileView, PeopleService } from './people.service.js';

@Controller()
@UseGuards(AuthGuard)
export class PeopleController {
  constructor(
    private readonly people: PeopleService,
    private readonly friends: FriendsService,
  ) {}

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

  /** The people the viewer shares a playlist or group with, A to Z. */
  @Get('people/friends')
  async friendsOf(@UserId() userId: string): Promise<Envelope<PublicUserView[], null>> {
    return ok(await this.friends.list(userId), null);
  }
}
