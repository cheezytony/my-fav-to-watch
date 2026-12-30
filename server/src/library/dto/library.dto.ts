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
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CATALOG_CATEGORIES } from '../../catalog/catalog-item.js';
import { COUNTRY_CODE, MAX_FILTER_VALUES } from '../../catalog/catalog-filters.js';
import { listParam } from '../../catalog/dto/list-param.js';
import { IsYearSpanList } from '../../catalog/dto/year-spans.js';
import { PageQueryDto } from '../../common/pagination/pagination.js';
import { MAX_TITLES_PER_ADD } from '../../common/validation/limits.js';
import { trim } from '../../common/validation/transforms.js';
import { ENTRY_STATUSES, type EntryStatus } from '../library-entry.entity.js';
import { LIBRARY_SORTS, type LibrarySort, SORT_ORDERS, type SortOrder } from '../library-query.js';

export const KIND_FILTERS = ['all', ...CATALOG_CATEGORIES] as const;

export type KindFilterValue = (typeof KIND_FILTERS)[number];

/** The longest library search, in characters. */
export const MAX_SEARCH_LENGTH = 100;

const RATINGS = ['0', '1', '2', '3', '4', '5'] as const;

const upperList = (params: { value: unknown }): unknown => {
  const list = listParam(params);

  return Array.isArray(list) ? list.map((code) => (typeof code === 'string' ? code.toUpperCase() : code)) : list;
};

/**
 * Lists take one value, a comma list or repeated values. An entry passes when it matches any value
 * in each list that is set, and every list that is set.
 */
export class LibraryQueryDto extends PageQueryDto {
  /** Kinds such as movie or album, or anime; "all" alone, or no kind, means every kind. */
  @IsOptional()
  @Transform(listParam)
  @IsArray()
  @IsIn(KIND_FILTERS, { each: true })
  kind?: KindFilterValue[];

  @IsOptional()
  @Transform(listParam)
  @IsArray()
  @IsIn(ENTRY_STATUSES, { each: true, message: 'status must be finished, in-progress, on-repeat or unwatched' })
  status?: EntryStatus[];

  /** Star ratings from 0 to 5; 0 picks titles not rated yet. */
  @IsOptional()
  @Transform(listParam)
  @IsArray()
  @IsIn(RATINGS, { each: true, message: 'rating must be whole stars from 0 to 5' })
  rating?: (typeof RATINGS)[number][];

  /** Release years: "1994", "1990-1999", "-1979" or "2020-". */
  @IsOptional()
  @Transform(listParam)
  @IsArray()
  @ArrayMaxSize(MAX_FILTER_VALUES)
  @IsYearSpanList()
  years?: string[];

  /** Genres exactly as the titles have them, such as meta.facets.genres lists. */
  @IsOptional()
  @Transform(listParam)
  @IsArray()
  @ArrayMaxSize(MAX_FILTER_VALUES)
  @IsString({ each: true })
  @Length(1, 60, { each: true })
  genre?: string[];

  /** Countries of origin as ISO 3166-1 alpha-2 codes, such as NG or GB. */
  @IsOptional()
  @Transform(upperList)
  @IsArray()
  @ArrayMaxSize(MAX_FILTER_VALUES)
  @IsString({ each: true })
  @Matches(COUNTRY_CODE, { each: true, message: 'country must be two-letter ISO codes such as NG' })
  country?: string[];

  /** Words to find in a title, its artist, director or cast, its album or the entry's note. */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(MAX_SEARCH_LENGTH, { message: `Search with up to ${MAX_SEARCH_LENGTH} characters.` })
  q?: string;

  /** added (the default), rating, title or year. */
  @IsOptional()
  @IsIn(LIBRARY_SORTS, { message: 'sort must be added, rating, title or year' })
  sort?: LibrarySort;

  /** asc or desc; each sort has its own default. */
  @IsOptional()
  @IsIn(SORT_ORDERS, { message: 'order must be asc or desc' })
  order?: SortOrder;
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

/** Library entries picked together, by the entry's own id. */
class PickedEntries {
  @IsArray()
  @ArrayMinSize(1, { message: 'Pick at least one title.' })
  @ArrayMaxSize(MAX_TITLES_PER_ADD, { message: `Pick up to ${MAX_TITLES_PER_ADD} titles at a time.` })
  @IsUUID('all', { each: true, message: 'Those are not library entries.' })
  ids!: string[];
}

export class RemoveEntriesDto extends PickedEntries {}

export class RestoreEntriesDto extends PickedEntries {}

/** Gives every picked entry the same status, such as marking them all watched. */
export class UpdateEntriesDto extends PickedEntries {
  @IsIn(ENTRY_STATUSES, { message: 'Choose finished, in progress, on repeat or unwatched.' })
  status!: EntryStatus;
}
