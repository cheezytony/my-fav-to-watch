import { Body, Controller, Delete, Get, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { IdParam } from '../common/validation/id-param.js';
import { AuthGuard, UserId } from '../auth/auth.guard.js';
import { type Envelope, ok } from '../common/envelope.js';
import { type PageMeta, toPage } from '../common/pagination/pagination.js';
import { AddEntriesDto, AddEntryDto, LibraryQueryDto, UpdateEntryDto } from './dto/library.dto.js';
import type { AddEntriesView, LibraryEntryView } from './library-entry.view.js';
import { LibraryService } from './library.service.js';

@Controller('library')
@UseGuards(AuthGuard)
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  @Get()
  async list(
    @UserId() userId: string,
    @Query() query: LibraryQueryDto,
  ): Promise<Envelope<LibraryEntryView[], PageMeta>> {
    const { items, meta } = await this.library.list(userId, query.kind ?? 'all', toPage(query, 50));

    return ok(items, meta);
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
