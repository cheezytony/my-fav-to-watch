import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { trim, trimLower } from '../../common/validation/transforms.js';

export const PASSWORD_RULES = { min: 8, max: 128 } as const;

export const HANDLE_PATTERN = /^[a-z0-9_.]{3,24}$/;

class Credentials {
  @Transform(trimLower)
  @IsEmail({}, { message: 'Enter a valid email address.' })
  @MaxLength(254, { message: 'Use up to 254 characters.' })
  email!: string;

  @IsString()
  @MinLength(PASSWORD_RULES.min, { message: `Use at least ${PASSWORD_RULES.min} characters.` })
  @MaxLength(PASSWORD_RULES.max, { message: `Use up to ${PASSWORD_RULES.max} characters.` })
  password!: string;
}

/** Onboarding. Email and password are optional: without them the account lives on this device. */
export class RegisterDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Enter your name.' })
  @MaxLength(60, { message: 'Use up to 60 characters.' })
  name!: string;

  @Transform(trimLower)
  @IsString()
  @Matches(HANDLE_PATTERN, { message: 'Use 3 to 24 letters, numbers, dots or underscores.' })
  handle!: string;

  @IsOptional()
  @IsArray()
  // People pick as many genres as they like; the cap only stops runaway payloads.
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  favoriteGenres?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(48, { each: true })
  starterItemIds?: string[];

  @ValidateIf((dto: RegisterDto) => dto.email !== undefined || dto.password !== undefined)
  @Transform(trimLower)
  @IsEmail({}, { message: 'Enter a valid email address.' })
  @MaxLength(254, { message: 'Use up to 254 characters.' })
  email?: string;

  @ValidateIf((dto: RegisterDto) => dto.email !== undefined || dto.password !== undefined)
  @IsString({ message: 'Choose a password.' })
  @MinLength(PASSWORD_RULES.min, { message: `Use at least ${PASSWORD_RULES.min} characters.` })
  @MaxLength(PASSWORD_RULES.max, { message: `Use up to ${PASSWORD_RULES.max} characters.` })
  password?: string;
}

export class LoginDto extends Credentials {}

/** A handle someone is about to choose, checked while they type. */
export class HandleQueryDto {
  @Transform(trimLower)
  @IsString()
  @Matches(HANDLE_PATTERN, { message: 'Use 3 to 24 letters, numbers, dots or underscores.' })
  handle!: string;
}

/** Turns an account that lives on one device into one they can sign in to anywhere. */
export class CreateAccountDto extends Credentials {}

export class RefreshDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  refreshToken!: string;
}
