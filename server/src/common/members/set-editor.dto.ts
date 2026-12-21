import { IsBoolean } from 'class-validator';

/** Lets a member edit a playlist or group, or takes that away. Only the owner can send it. */
export class SetEditorDto {
  @IsBoolean({ message: 'Say whether they can edit.' })
  canEdit!: boolean;
}
