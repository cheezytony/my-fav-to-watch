import { Body, Controller, Delete, Get, Headers, HttpCode, Post, UseGuards } from '@nestjs/common';
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/server';
import { type Envelope, ok } from '../../common/envelope.js';
import { IdParam } from '../../common/validation/id-param.js';
import { AuthGuard, UserId } from '../auth.guard.js';
import type { Session } from '../auth.service.js';
import { AddPasskeyDto, PasskeySignInDto } from './dto/passkey.dto.js';
import { type PasskeyPrompt, PasskeysService } from './passkeys.service.js';
import type { PasskeyView } from './passkey.view.js';

@Controller()
export class PasskeysController {
  constructor(private readonly passkeys: PasskeysService) {}

  @Post('auth/passkeys/options')
  @HttpCode(200)
  async signInOptions(
    @Headers('origin') origin?: string,
  ): Promise<Envelope<PasskeyPrompt<PublicKeyCredentialRequestOptionsJSON>, null>> {
    return ok(await this.passkeys.signInOptions(origin), null);
  }

  @Post('auth/passkeys/sign-in')
  @HttpCode(200)
  async signIn(@Body() body: PasskeySignInDto): Promise<Envelope<Session, null>> {
    return ok(await this.passkeys.signIn(body), null);
  }

  @Get('me/passkeys')
  @UseGuards(AuthGuard)
  async list(@UserId() userId: string): Promise<Envelope<PasskeyView[], null>> {
    return ok(await this.passkeys.list(userId), null);
  }

  @Post('me/passkeys/options')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  async addOptions(
    @UserId() userId: string,
    @Headers('origin') origin?: string,
  ): Promise<Envelope<PasskeyPrompt<PublicKeyCredentialCreationOptionsJSON>, null>> {
    return ok(await this.passkeys.addOptions(userId, origin), null);
  }

  @Post('me/passkeys')
  @UseGuards(AuthGuard)
  async add(@UserId() userId: string, @Body() body: AddPasskeyDto): Promise<Envelope<PasskeyView, null>> {
    return ok(await this.passkeys.add(userId, body), null);
  }

  @Delete('me/passkeys/:id')
  @UseGuards(AuthGuard)
  async remove(
    @UserId() userId: string,
    @IdParam('id', 'That passkey') id: string,
  ): Promise<Envelope<{ id: string }, null>> {
    await this.passkeys.remove(userId, id);

    return ok({ id }, null);
  }
}
