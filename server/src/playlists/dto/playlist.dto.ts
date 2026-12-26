import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { PageQueryDto } from '../../common/pagination/pagination.js';
import { MAX_TITLES_PER_ADD } from '../../common/validation/limits.js';
import { trim } from '../../common/validation/transforms.js';
import { VISIBILITIES, type Visibility } from '../playlist.entity.js';

export class CreatePlaylistDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Give it a title.' })
  @MaxLength(60, { message: 'Use up to 60 characters.' })
  title!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(160, { message: 'Use up to 160 characters.' })
  description?: string;

  @IsOptional()
  @IsIn(VISIBILITIES, { message: 'Choose public or private.' })
  visibility?: Visibility;

  @IsOptional()
  @ValidateIf((_dto, value) => value !== null && value !== '')
  @IsUUID('all', { message: 'That group was not found.' })
  groupId?: string | null;
}

export class UpdatePlaylistDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Give it a title.' })
  @MaxLength(60, { message: 'Use up to 60 characters.' })
  title?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(160, { message: 'Use up to 160 characters.' })
  description?: string;

  @IsOptional()
  @IsIn(VISIBILITIES, { message: 'Choose public or private.' })
  visibility?: Visibility;
}

export class AddPlaylistItemsDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Pick at least one title.' })
  @ArrayMaxSize(MAX_TITLES_PER_ADD, { message: `Pick up to ${MAX_TITLES_PER_ADD} titles at a time.` })
  @IsString({ each: true })
  @MaxLength(48, { each: true })
  itemIds!: string[];
}

/** Titles picked to come out of a playlist together. */
export class RemovePlaylistItemsDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Pick at least one title.' })
  @ArrayMaxSize(MAX_TITLES_PER_ADD, { message: `Pick up to ${MAX_TITLES_PER_ADD} titles at a time.` })
  @IsString({ each: true })
  @MaxLength(48, { each: true })
  itemIds!: string[];
}

export class ReorderPlaylistItemsDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Send the titles in their new order.' })
  @ArrayMaxSize(500)
  @IsString({ each: true })
  @MaxLength(48, { each: true })
  itemIds!: string[];
}

export class PlaylistsQueryDto extends PageQueryDto {}
