import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export type PageMeta = { page: number; pageSize: number; total: number; totalPages: number };

export class PageQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}

export type Page = { page: number; pageSize: number; skip: number };

export const toPage = (query: PageQueryDto, defaultSize = 20): Page => {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? defaultSize;

  return { page, pageSize, skip: (page - 1) * pageSize };
};

export const pageMeta = ({ page, pageSize }: Page, total: number): PageMeta => ({
  page,
  pageSize,
  total,
  totalPages: Math.max(1, Math.ceil(total / pageSize)),
});
