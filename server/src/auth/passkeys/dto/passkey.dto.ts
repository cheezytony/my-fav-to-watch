import { Transform } from 'class-transformer';
import { IsNotEmpty, IsObject, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { trim } from '../../../common/validation/transforms.js';

/** The browser's answer to a passkey prompt, checked by @simplewebauthn/server rather than field by field. */
class CeremonyDto {
  /** The id that came with the options, naming the one-time challenge. */
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{16,64}$/, { message: 'That passkey prompt has expired. Try again.' })
  challengeId!: string;

  @IsObject({ message: 'Send the passkey response from the browser.' })
  response!: Record<string, unknown>;
}

export class PasskeySignInDto extends CeremonyDto {}

export class AddPasskeyDto extends CeremonyDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Give the passkey a name.' })
  @MaxLength(60, { message: 'Use up to 60 characters.' })
  name?: string;
}
