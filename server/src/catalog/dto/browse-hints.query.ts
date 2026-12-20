import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length } from 'class-validator';

const tidy = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value;

/** What the app already knows, so a music page can be found on iTunes when MusicBrainz is down. */
export class BrowseHintsQueryDto {
  /** The title, for an album or track the database doesn't hold yet. */
  @IsOptional()
  @Transform(tidy)
  @IsString()
  @Length(1, 200)
  title?: string;

  /** The artist of that album or track. */
  @IsOptional()
  @Transform(tidy)
  @IsString()
  @Length(1, 200)
  creator?: string;

  /** The artist's name, for an artist page. */
  @IsOptional()
  @Transform(tidy)
  @IsString()
  @Length(1, 200)
  name?: string;
}
