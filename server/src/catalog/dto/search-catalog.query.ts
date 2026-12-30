import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';
import { CATALOG_KINDS } from '../catalog-item.js';
import { COUNTRY_CODE, MAX_FILTER_VALUES } from '../catalog-filters.js';
import { GENRE_PATTERN, listParam } from './list-param.js';
import { FILTER_YEARS, IsYearSpanList } from './year-spans.js';
import { CURSOR_PATTERN } from '../search-cursor.js';

export { FILTER_YEARS };

const trimmed = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value;

/** "anime" searches films and shows and keeps only anime. */
export const SEARCH_KINDS = ['all', ...CATALOG_KINDS, 'anime'] as const;

export type SearchKind = (typeof SEARCH_KINDS)[number];

export class SearchCatalogQueryDto {
  @Transform(trimmed)
  @IsString()
  @Length(2, 100)
  q!: string;

  @IsOptional()
  @IsIn(SEARCH_KINDS)
  kind: SearchKind = 'all';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit = 12;

  /** First year to include. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(FILTER_YEARS.min)
  @Max(FILTER_YEARS.max)
  yearFrom?: number;

  /** Last year to include. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(FILTER_YEARS.min)
  @Max(FILTER_YEARS.max)
  yearTo?: number;

  /**
   * Year spans, any of which a title may fall in: "1994", "1990-1999", "-1979" or "2020-", as a
   * comma list or repeated. yearFrom and yearTo add one more span.
   */
  @IsOptional()
  @Transform(listParam)
  @IsArray()
  @ArrayMaxSize(MAX_FILTER_VALUES)
  @IsYearSpanList()
  years?: string[];

  /** Genres such as Drama, Sci-fi, Hip-hop or R&B, any of which a title may have. One, a comma list or repeated. */
  @IsOptional()
  @Transform(listParam)
  @IsArray()
  @ArrayMaxSize(MAX_FILTER_VALUES)
  @IsString({ each: true })
  @Length(2, 40, { each: true })
  @Matches(GENRE_PATTERN, { each: true, message: "genre may only hold letters, digits, spaces and & + ' -" })
  genre?: string[];

  /** Countries of origin as ISO 3166-1 alpha-2 codes, such as NG or GB, any of which a title may be from. */
  @IsOptional()
  @Transform((params: { value: unknown }) => {
    const list = listParam(params);

    return Array.isArray(list) ? list.map((code) => (typeof code === 'string' ? code.toUpperCase() : code)) : list;
  })
  @IsArray()
  @ArrayMaxSize(MAX_FILTER_VALUES)
  @IsString({ each: true })
  @Matches(COUNTRY_CODE, { each: true, message: 'country must be two-letter ISO codes such as NG' })
  country?: string[];

  /** Where the next page starts, exactly as the last page's meta.nextCursor gave it. Leave out for the first page. */
  @IsOptional()
  @IsString()
  @Matches(CURSOR_PATTERN, { message: 'cursor must be a nextCursor from an earlier page' })
  cursor?: string;
}
