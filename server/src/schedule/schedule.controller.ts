import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, UserId } from '../auth/auth.guard.js';
import { type Envelope, ok } from '../common/envelope.js';
import { NotFoundException } from '../common/errors/app-exceptions.js';
import { IdParam } from '../common/validation/id-param.js';
import {
  CreateSeriesPlanDto,
  CreateWatchEventDto,
  EventsQueryDto,
  RescheduleWatchEventDto,
  SaveScheduleSettingsDto,
  SettingsQueryDto,
  UpdateSeriesPlanDto,
  UpdateWatchEventDto,
} from './dto/schedule.dto.js';
import type { EpisodeInfo, SeasonInfo } from './episodes.service.js';
import type { Settings } from './planner.service.js';
import { PromptsService } from './prompts.service.js';
import { ScheduleService } from './schedule.service.js';
import type { SeriesPlanView, WatchEventView } from './schedule.view.js';

const showId = (itemId: string): string => {
  if (!/^tmt_\d+$/.test(itemId)) {
    throw new NotFoundException('That show');
  }

  return itemId;
};

@Controller('schedule')
@UseGuards(AuthGuard)
export class ScheduleController {
  constructor(
    private readonly schedule: ScheduleService,
    private readonly asks: PromptsService,
  ) {}

  @Get('settings')
  async settings(@UserId() userId: string, @Query() query: SettingsQueryDto): Promise<Envelope<Settings, null>> {
    return ok(await this.schedule.settings(userId, query.timeZone), null);
  }

  @Put('settings')
  async saveSettings(
    @UserId() userId: string,
    @Body() body: SaveScheduleSettingsDto,
  ): Promise<Envelope<Settings, null>> {
    return ok(await this.schedule.saveSettings(userId, body), null);
  }

  @Get('events')
  async list(@UserId() userId: string, @Query() query: EventsQueryDto): Promise<Envelope<WatchEventView[], null>> {
    return ok(await this.schedule.list(userId, query.from, query.to), null);
  }

  /** Watches that ended without an answer. Asking also sends any asks that are due. */
  @Get('prompts')
  async prompts(@UserId() userId: string): Promise<Envelope<WatchEventView[], null>> {
    await this.asks.sweep(userId);

    return ok(await this.schedule.awaitingAnswer(userId), null);
  }

  @Get('events/:id')
  async get(
    @UserId() userId: string,
    @IdParam('id', 'That watch') id: string,
  ): Promise<Envelope<WatchEventView, null>> {
    return ok(await this.schedule.get(userId, id), null);
  }

  @Post('events')
  async create(@UserId() userId: string, @Body() body: CreateWatchEventDto): Promise<Envelope<WatchEventView, null>> {
    return ok(await this.schedule.create(userId, body), null);
  }

  @Patch('events/:id')
  async update(
    @UserId() userId: string,
    @IdParam('id', 'That watch') id: string,
    @Body() body: UpdateWatchEventDto,
  ): Promise<Envelope<WatchEventView, null>> {
    return ok(await this.schedule.update(userId, id, body), null);
  }

  @Post('events/:id/reschedule')
  @HttpCode(200)
  async reschedule(
    @UserId() userId: string,
    @IdParam('id', 'That watch') id: string,
    @Body() body: RescheduleWatchEventDto,
  ): Promise<Envelope<WatchEventView, null>> {
    return ok(await this.schedule.reschedule(userId, id, body.startsAt), null);
  }

  @Delete('events/:id')
  async remove(
    @UserId() userId: string,
    @IdParam('id', 'That watch') id: string,
  ): Promise<Envelope<{ id: string }, null>> {
    return ok(await this.schedule.remove(userId, id), null);
  }

  @Post('events/:id/restore')
  @HttpCode(200)
  async restore(
    @UserId() userId: string,
    @IdParam('id', 'That watch') id: string,
  ): Promise<Envelope<WatchEventView, null>> {
    return ok(await this.schedule.restore(userId, id), null);
  }

  @Get('series')
  async series(@UserId() userId: string): Promise<Envelope<SeriesPlanView[], null>> {
    return ok(await this.schedule.seriesList(userId), null);
  }

  @Post('series')
  async startSeries(
    @UserId() userId: string,
    @Body() body: CreateSeriesPlanDto,
  ): Promise<Envelope<SeriesPlanView, null>> {
    return ok(await this.schedule.startSeries(userId, body), null);
  }

  @Patch('series/:id')
  async updateSeries(
    @UserId() userId: string,
    @IdParam('id', 'That series') id: string,
    @Body() body: UpdateSeriesPlanDto,
  ): Promise<Envelope<SeriesPlanView, null>> {
    return ok(await this.schedule.updateSeries(userId, id, body), null);
  }

  @Delete('series/:id')
  async stopSeries(
    @UserId() userId: string,
    @IdParam('id', 'That series') id: string,
  ): Promise<Envelope<{ id: string }, null>> {
    return ok(await this.schedule.stopSeries(userId, id), null);
  }

  /** A show's seasons, to pick where a series starts or which episode to place. */
  @Get('shows/:itemId/seasons')
  async seasons(@Param('itemId') itemId: string): Promise<Envelope<SeasonInfo[], null>> {
    return ok(await this.schedule.seasons(showId(itemId)), null);
  }

  @Get('shows/:itemId/seasons/:season')
  async episodes(
    @Param('itemId') itemId: string,
    @Param('season', new ParseIntPipe({ exceptionFactory: () => new NotFoundException('That season') })) season: number,
  ): Promise<Envelope<EpisodeInfo[], null>> {
    return ok(await this.schedule.seasonEpisodes(showId(itemId), season), null);
  }
}
