import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { EVENT_STATUSES, type EventStatus } from '../watch-event.entity.js';

/** The most weekly watch times someone can keep. */
export const MAX_SLOTS = 28;

export class WeeklySlotDto {
  /** 0 is Sunday. */
  @IsInt()
  @Min(0)
  @Max(6)
  day!: number;

  /** Minutes after midnight. */
  @IsInt()
  @Min(0)
  @Max(1439)
  start!: number;

  /** Minutes after midnight, after start; 1440 is midnight at the end of the day. */
  @IsInt()
  @Min(1)
  @Max(1440)
  end!: number;
}

export class SaveScheduleSettingsDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  timeZone!: string;

  @IsArray()
  @ArrayMaxSize(MAX_SLOTS, { message: `Keep it to ${MAX_SLOTS} watch times.` })
  @ValidateNested({ each: true })
  @Type(() => WeeklySlotDto)
  slots!: WeeklySlotDto[];

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  episodesPerDay?: number;
}

export class SettingsQueryDto {
  /** The device's zone, used for the starting watch times until settings are saved. */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timeZone?: string;
}

export class EventsQueryDto {
  @IsISO8601({ strict: true }, { message: 'from must be a date and time.' })
  from!: string;

  @IsISO8601({ strict: true }, { message: 'to must be a date and time.' })
  to!: string;
}

/** Puts a film, or one episode of a show, on the calendar at a time someone picked. */
export class CreateWatchEventDto {
  @IsString()
  @IsNotEmpty({ message: 'Pick a title.' })
  @MaxLength(48)
  itemId!: string;

  @IsISO8601({ strict: true }, { message: 'Pick a start time.' })
  startsAt!: string;

  /** Leave out to use the film's or episode's length. */
  @IsOptional()
  @IsISO8601({ strict: true })
  endsAt?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(999)
  season?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(9999)
  episode?: number;

  /** The device's zone, saved with the starting watch times if none are saved yet. */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timeZone?: string;
}

/** Moves an event, or answers whether it was watched. */
export class UpdateWatchEventDto {
  @IsOptional()
  @IsISO8601({ strict: true })
  startsAt?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  endsAt?: string;

  @IsOptional()
  @IsIn(EVENT_STATUSES, { message: 'status must be planned, watched or missed' })
  status?: EventStatus;

  /**
   * False hands an episode a series filled in back to the series, which places it again, as Undo
   * does after it was dragged somewhere. A move without it pins the event where it lands.
   */
  @IsOptional()
  @IsBoolean()
  pinned?: boolean;
}

export class RescheduleWatchEventDto {
  /** Leave out for the next free watch time it fits in. */
  @IsOptional()
  @IsISO8601({ strict: true })
  startsAt?: string;
}

/** Starts filling watch times with a show's episodes. */
export class CreateSeriesPlanDto {
  @IsString()
  @IsNotEmpty({ message: 'Pick a show.' })
  @MaxLength(48)
  itemId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(999)
  season?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(9999)
  episode?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  episodesPerDay?: number;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  timeZone?: string;
}

export class UpdateSeriesPlanDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  episodesPerDay?: number;

  @IsOptional()
  @IsIn(['active', 'paused'], { message: 'status must be active or paused' })
  status?: 'active' | 'paused';

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(999)
  season?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(9999)
  episode?: number;
}
