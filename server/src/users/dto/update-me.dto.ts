import { Transform } from 'class-transformer';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { trim } from '../../common/validation/transforms.js';

export class UpdateMeDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Enter your name.' })
  @MaxLength(60, { message: 'Use up to 60 characters.' })
  name?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(160, { message: 'Use up to 160 characters.' })
  bio?: string;

  @IsOptional()
  @IsBoolean()
  isProfilePublic?: boolean;
}
