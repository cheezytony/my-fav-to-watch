import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length, Matches } from 'class-validator';

const upper = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;
const tidy = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value;

export class LinksQueryDto {
  /** Country for availability and music storefronts, as an ISO 3166-1 alpha-2 code. Defaults to where the request comes from. */
  @IsOptional()
  @Transform(upper)
  @IsString()
  @Matches(/^[A-Z]{2}$/, { message: 'region must be a two-letter country code' })
  region?: string;

  /** The title, for music the database doesn't hold yet. */
  @IsOptional()
  @Transform(tidy)
  @IsString()
  @Length(1, 200)
  title?: string;

  /** The artist, for music the database doesn't hold yet. */
  @IsOptional()
  @Transform(tidy)
  @IsString()
  @Length(1, 200)
  creator?: string;
}
