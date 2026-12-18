import { Global, Module } from '@nestjs/common';
import { InviteCodesService } from './invite-codes.service.js';

@Global()
@Module({ providers: [InviteCodesService], exports: [InviteCodesService] })
export class InviteCodesModule {}
