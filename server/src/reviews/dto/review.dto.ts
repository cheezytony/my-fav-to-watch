import { ArrayMaxSize, ArrayMinSize, IsArray, IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

/** The most friends one ask can go to. */
export const MAX_REVIEW_ASKS = 20;

export class CreateReviewRequestsDto {
  @IsString()
  @IsNotEmpty({ message: 'Pick a title.' })
  @MaxLength(48)
  itemId!: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Pick at least one friend.' })
  @ArrayMaxSize(MAX_REVIEW_ASKS, { message: `Pick up to ${MAX_REVIEW_ASKS} friends at a time.` })
  @IsUUID('all', { each: true, message: 'Pick friends from the list.' })
  userIds!: string[];
}
