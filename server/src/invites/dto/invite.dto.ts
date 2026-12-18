import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class InviteCodeDto {
  @IsString()
  @IsNotEmpty({ message: 'Enter a code.' })
  @MaxLength(40)
  code!: string;
}
