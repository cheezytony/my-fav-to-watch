import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CATALOG_KINDS } from '../../catalog/catalog-item.js';
import { PageQueryDto } from '../../common/pagination/pagination.js';
import { MAX_TITLES_PER_ADD } from '../../common/validation/limits.js';
import { trim } from '../../common/validation/transforms.js';
import { ENTRY_STATUSES, type EntryStatus } from '../library-entry.entity.js';

const KIND_FILTERS = ['all', ...CATALOG_KINDS] as const;

export class LibraryQueryDto extends PageQueryDto {
  @IsOptional()
  @IsIn(KIND_FILTERS)
  kind?: (typeof KIND_FILTERS)[number];
}

class EntryFields {
  @IsOptional()
  @IsIn(ENTRY_STATUSES, { message: 'Choose finished, in progress, on repeat or unwatched.' })
  status?: EntryStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(5)
  rating?: number;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(280, { message: 'Use up to 280 characters.' })
  note?: string;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}

export class AddEntryDto extends EntryFields {
  @IsString()
  @IsNotEmpty({ message: 'Pick a title.' })
  @MaxLength(48)
  itemId!: string;
}

/** Several titles at once; the other fields go on each of them. */
export class AddEntriesDto extends EntryFields {
  @IsArray()
  @ArrayMinSize(1, { message: 'Pick at least one title.' })
  @ArrayMaxSize(MAX_TITLES_PER_ADD, { message: `Pick up to ${MAX_TITLES_PER_ADD} titles at a time.` })
  @IsString({ each: true })
  @IsNotEmpty({ each: true, message: 'Pick a title.' })
  @MaxLength(48, { each: true })
  itemIds!: string[];
}

export class UpdateEntryDto extends EntryFields {}
