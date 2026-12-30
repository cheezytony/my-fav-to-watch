import { IsIn, IsUUID } from 'class-validator';
import { TARGET_TYPES, type TargetType } from '../subscription-target.js';

export class SubscriptionTargetParams {
  @IsIn(TARGET_TYPES, { message: 'Subscribe to a playlist, a group or a library.' })
  type!: TargetType;

  @IsUUID('all', { message: 'That id doesn’t look right.' })
  id!: string;
}
