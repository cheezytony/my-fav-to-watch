import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { AuthGuard, UserId } from '../auth/auth.guard.js';
import { type Envelope, ok } from '../common/envelope.js';
import { UpdateMeDto } from './dto/update-me.dto.js';
import { UsersService } from './users.service.js';
import type { UserView } from './user.view.js';

@Controller('me')
@UseGuards(AuthGuard)
export class MeController {
  constructor(private readonly users: UsersService) {}

  @Get()
  async me(@UserId() userId: string): Promise<Envelope<UserView, null>> {
    return ok(await this.users.getMe(userId), null);
  }

  @Patch()
  async update(@UserId() userId: string, @Body() body: UpdateMeDto): Promise<Envelope<UserView, null>> {
    return ok(await this.users.updateMe(userId, body), null);
  }
}
