import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfigService } from '../config/app-config.service.js';
import { AuthGuard } from './auth.guard.js';
import { RefreshTokenEntity } from './refresh-token.entity.js';
import { TokensService } from './tokens.service.js';

/** Global so every feature module can guard its routes. */
@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([RefreshTokenEntity]),
    JwtModule.registerAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({ secret: config.get('JWT_ACCESS_SECRET') }),
    }),
  ],
  providers: [TokensService, AuthGuard],
  exports: [TokensService, AuthGuard],
})
export class TokensModule {}
