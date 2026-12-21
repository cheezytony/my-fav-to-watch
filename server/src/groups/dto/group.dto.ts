import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PageQueryDto } from '../../common/pagination/pagination.js';
import { trim } from '../../common/validation/transforms.js';
import { VISIBILITIES, type Visibility } from '../../playlists/playlist.entity.js';

export class CreateGroupDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Give it a name.' })
  @MaxLength(60, { message: 'Use up to 60 characters.' })
  name!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(160, { message: 'Use up to 160 characters.' })
  description?: string;

  @IsOptional()
  @IsIn(VISIBILITIES, { message: 'Choose public or private.' })
  visibility?: Visibility;
}

export class GroupsQueryDto extends PageQueryDto {}

export class UpdateGroupDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Give it a name.' })
  @MaxLength(60, { message: 'Use up to 60 characters.' })
  name?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(160, { message: 'Use up to 160 characters.' })
  description?: string;

  @IsOptional()
  @IsIn(VISIBILITIES, { message: 'Choose public or private.' })
  visibility?: Visibility;
}
