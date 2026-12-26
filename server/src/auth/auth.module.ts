import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { UserEntity } from '../users/user.entity.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { LoginAttemptsService } from './login-attempts.service.js';
import { PasskeyEntity } from './passkeys/passkey.entity.js';
import { PasskeysController } from './passkeys/passkeys.controller.js';
import { PasskeysService } from './passkeys/passkeys.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity, PasskeyEntity]), NotificationsModule],
  controllers: [AuthController, PasskeysController],
  providers: [AuthService, LoginAttemptsService, PasskeysService],
})
export class AuthModule {}
