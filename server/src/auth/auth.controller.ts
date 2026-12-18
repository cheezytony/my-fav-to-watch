import { Body, Controller, Get, HttpCode, Post, Query, UseGuards } from '@nestjs/common';
import { type Envelope, ok } from '../common/envelope.js';
import type { UserView } from '../users/user.view.js';
import { AuthGuard, UserId } from './auth.guard.js';
import { type Session, AuthService } from './auth.service.js';
import { CreateAccountDto, HandleQueryDto, LoginDto, RefreshDto, RegisterDto } from './dto/auth.dto.js';
import type { TokenPair } from './tokens.service.js';

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Lets onboarding say a handle is taken before the person reaches the last step. */
  @Get('auth/handle-available')
  async handleAvailable(
    @Query() { handle }: HandleQueryDto,
  ): Promise<Envelope<{ handle: string; available: boolean }, null>> {
    return ok({ handle, available: await this.auth.isHandleAvailable(handle) }, null);
  }

  @Post('auth/register')
  async register(@Body() body: RegisterDto): Promise<Envelope<Session, null>> {
    return ok(await this.auth.register(body), null);
  }

  @Post('auth/login')
  @HttpCode(200)
  async login(@Body() body: LoginDto): Promise<Envelope<Session, null>> {
    return ok(await this.auth.login(body), null);
  }

  @Post('auth/refresh')
  @HttpCode(200)
  async refresh(@Body() { refreshToken }: RefreshDto): Promise<Envelope<TokenPair, null>> {
    return ok(await this.auth.refresh(refreshToken), null);
  }

  @Post('auth/logout')
  @HttpCode(200)
  async logout(@Body() { refreshToken }: RefreshDto): Promise<Envelope<{ signedOut: true }, null>> {
    await this.auth.logout(refreshToken);

    return ok({ signedOut: true as const }, null);
  }

  @Post('me/account')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  async createAccount(@UserId() userId: string, @Body() body: CreateAccountDto): Promise<Envelope<UserView, null>> {
    return ok(await this.auth.createAccount(userId, body), null);
  }
}
