import { Body, Controller, Delete, Get, HttpCode, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { IdParam } from '../common/validation/id-param.js';
import { AuthGuard, UserId } from '../auth/auth.guard.js';
import { type Envelope, ok } from '../common/envelope.js';
import { toPage } from '../common/pagination/pagination.js';
import { libraryListQuery } from './dto/library-list-query.js';
import {
  AddEntriesDto,
  AddEntryDto,
  LibraryQueryDto,
  RemoveEntriesDto,
  RestoreEntriesDto,
  UpdateEntriesDto,
  UpdateEntryDto,
} from './dto/library.dto.js';
import type { AddEntriesView, ChangeEntriesView, LibraryEntryView } from './library-entry.view.js';
import { type KindCountsView, type LibraryPageMeta, LibraryService } from './library.service.js';

@Controller('library')
@UseGuards(AuthGuard)
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  @Get()
  async list(
    @UserId() userId: string,
    @Query() query: LibraryQueryDto,
  ): Promise<Envelope<LibraryEntryView[], LibraryPageMeta>> {
    const { items, meta } = await this.library.list(userId, libraryListQuery(query), toPage(query, 50));

    return ok(items, meta);
  }

  /** How many movies, shows, albums and tracks are in the whole library. Declared before :id so it isn't read as one. */
  @Get('stats')
  async stats(@UserId() userId: string): Promise<Envelope<KindCountsView, null>> {
    return ok(await this.library.kindCounts(userId), null);
  }

  @Get(':id')
  async get(
    @UserId() userId: string,
    @IdParam('id', 'That library entry') id: string,
  ): Promise<Envelope<LibraryEntryView, null>> {
    return ok(await this.library.get(userId, id), null);
  }

  @Post()
  async add(@UserId() userId: string, @Body() body: AddEntryDto): Promise<Envelope<LibraryEntryView, null>> {
    return ok(await this.library.add(userId, body), null);
  }

  /** Adds up to 100 titles at once and says what happened to each. */
  @Post('batch')
  async addMany(@UserId() userId: string, @Body() body: AddEntriesDto): Promise<Envelope<AddEntriesView, null>> {
    return ok(await this.library.addMany(userId, body), null);
  }

  /** Removes up to 100 entries at once; ids not in the library come back in missingIds. */
  @Post('batch/remove')
  @HttpCode(200)
  async removeMany(@UserId() userId: string, @Body() body: RemoveEntriesDto): Promise<Envelope<ChangeEntriesView, null>> {
    return ok(await this.library.removeMany(userId, body.ids), null);
  }

  /** Puts back up to 100 removed entries as they were: the undo of a remove. */
  @Post('batch/restore')
  @HttpCode(200)
  async restoreMany(@UserId() userId: string, @Body() body: RestoreEntriesDto): Promise<Envelope<ChangeEntriesView, null>> {
    return ok(await this.library.restoreMany(userId, body.ids), null);
  }

  /** Gives up to 100 entries the same status at once. */
  @Patch('batch')
  async updateMany(@UserId() userId: string, @Body() body: UpdateEntriesDto): Promise<Envelope<ChangeEntriesView, null>> {
    return ok(await this.library.updateMany(userId, body), null);
  }

  @Patch(':id')
  async update(
    @UserId() userId: string,
    @IdParam('id', 'That library entry') id: string,
    @Body() body: UpdateEntryDto,
  ): Promise<Envelope<LibraryEntryView, null>> {
    return ok(await this.library.update(userId, id, body), null);
  }

  @Delete(':id')
  async remove(
    @UserId() userId: string,
    @IdParam('id', 'That library entry') id: string,
  ): Promise<Envelope<{ id: string }, null>> {
    return ok(await this.library.remove(userId, id), null);
  }
}
