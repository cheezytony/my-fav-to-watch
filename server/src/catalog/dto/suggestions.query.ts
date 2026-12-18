import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';

const GENRE = /^[\p{L}\p{N}][\p{L}\p{N} &+'-]*$/u;

/** "Action,Sci-fi" or repeated ?genres=Action&genres=Sci-fi, as a tidy list. */
const genreList = ({ value }: { value: unknown }): unknown => {
  const parts = (Array.isArray(value) ? value : [value])
    .filter((part): part is string => typeof part === 'string')
    .flatMap((part) => part.split(','))
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  return [...new Set(parts)];
};

export class SuggestionsQueryDto {
  /** Film and show genres, such as Action or Sci-fi. */
  @IsOptional()
  @Transform(genreList)
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @Length(2, 40, { each: true })
  @Matches(GENRE, { each: true, message: "genres may only hold letters, digits, spaces and & + ' -" })
  genres: string[] = [];

  /** Music genres, such as Afrobeats or Jazz. */
  @IsOptional()
  @Transform(genreList)
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @Length(2, 40, { each: true })
  @Matches(GENRE, { each: true, message: "music may only hold letters, digits, spaces and & + ' -" })
  music: string[] = [];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  limit = 24;
}
