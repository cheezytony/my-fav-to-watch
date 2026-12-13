import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';
import { CATALOG_KINDS } from '../catalog-item.js';
import { COUNTRY_CODE } from '../catalog-filters.js';

export const FILTER_YEARS = { min: 1870, max: 2100 } as const;

const trimmed = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value;

export const SEARCH_KINDS = ['all', ...CATALOG_KINDS] as const;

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

  /** A genre name such as Drama, Sci-fi, Hip-hop or R&B. */
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @Length(2, 40)
  @Matches(/^[\p{L}\p{N}][\p{L}\p{N} &+'-]*$/u, { message: "genre may only hold letters, digits, spaces and & + ' -" })
  genre?: string;

  /** Country of origin as an ISO 3166-1 alpha-2 code, such as NG or GB. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(COUNTRY_CODE, { message: 'country must be a two-letter ISO code such as NG' })
  country?: string;
}
