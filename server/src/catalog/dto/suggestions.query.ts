import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';
import { GENRE_PATTERN, listParam } from './list-param.js';

export class SuggestionsQueryDto {
  /** Film and show genres, such as Action or Sci-fi. */
  @IsOptional()
  @Transform(listParam)
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @Length(2, 40, { each: true })
  @Matches(GENRE_PATTERN, { each: true, message: "genres may only hold letters, digits, spaces and & + ' -" })
  genres: string[] = [];

  /** Music genres, such as Afrobeats or Jazz. */
  @IsOptional()
  @Transform(listParam)
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @Length(2, 40, { each: true })
  @Matches(GENRE_PATTERN, { each: true, message: "music may only hold letters, digits, spaces and & + ' -" })
  music: string[] = [];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  limit = 24;
}
