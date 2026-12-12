import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { CATALOG_KINDS } from '../catalog-item.js';

export const SEARCH_KINDS = ['all', ...CATALOG_KINDS] as const;

export type SearchKind = (typeof SEARCH_KINDS)[number];

export class SearchCatalogQueryDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value))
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
}
