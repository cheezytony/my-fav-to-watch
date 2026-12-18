import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { FindOptionsWhere, Repository } from 'typeorm';
import { ConflictException, NotFoundException } from '../common/errors/app-exceptions.js';
import { type Page, type PageMeta, pageMeta } from '../common/pagination/pagination.js';
import { MediaItemsService } from '../media/media-items.service.js';
import type { AddEntryDto, UpdateEntryDto } from './dto/library.dto.js';
import { LibraryEntryEntity } from './library-entry.entity.js';
import { type LibraryEntryView, toLibraryEntryView } from './library-entry.view.js';

export type KindFilter = 'all' | 'movie' | 'show' | 'album' | 'track';

@Injectable()
export class LibraryService {
  constructor(
    @InjectRepository(LibraryEntryEntity) private readonly entries: Repository<LibraryEntryEntity>,
    private readonly media: MediaItemsService,
  ) {}

  async list(userId: string, kind: KindFilter, page: Page): Promise<{ items: LibraryEntryView[]; meta: PageMeta }> {
    const where: FindOptionsWhere<LibraryEntryEntity> = { userId, ...(kind === 'all' ? {} : { item: { kind } }) };
    const [rows, total] = await this.entries.findAndCount({
      where,
      relations: { item: true },
      order: { createdAt: 'DESC' },
      skip: page.skip,
      take: page.pageSize,
    });

    return { items: rows.map(toLibraryEntryView), meta: pageMeta(page, total) };
  }

  /** What anyone may see of someone's library: their public entries, or everything for themselves. */
  async listForProfile(userId: string, includePrivate: boolean, limit = 100): Promise<LibraryEntryView[]> {
    const rows = await this.entries.find({
      where: { userId, ...(includePrivate ? {} : { isPublic: true }) },
      relations: { item: true },
      order: { createdAt: 'DESC' },
      take: limit,
    });

    return rows.map(toLibraryEntryView);
  }

  async get(userId: string, id: string): Promise<LibraryEntryView> {
    return toLibraryEntryView(await this.find(userId, id));
  }

  async add(userId: string, input: AddEntryDto): Promise<LibraryEntryView> {
    const [known] = await this.media.knownIds([input.itemId]);

    if (!known) {
      throw new NotFoundException('That title', 'UNKNOWN_TITLE');
    }

    if (await this.entries.exists({ where: { userId, itemId: input.itemId } })) {
      throw new ConflictException('ALREADY_IN_LIBRARY', 'That one is already in your library.');
    }

    const saved = await this.entries.save(
      this.entries.create({
        userId,
        itemId: input.itemId,
        status: input.status ?? 'finished',
        rating: input.rating ?? 0,
        note: input.note ?? '',
        isPublic: input.isPublic ?? true,
      }),
    );

    return this.get(userId, saved.id);
  }

  async update(userId: string, id: string, changes: UpdateEntryDto): Promise<LibraryEntryView> {
    const entry = await this.find(userId, id);

    Object.assign(entry, Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined)));
    await this.entries.save(entry);

    return this.get(userId, id);
  }

  async remove(userId: string, id: string): Promise<{ id: string }> {
    const entry = await this.find(userId, id);

    await this.entries.softRemove(entry);

    return { id };
  }

  private async find(userId: string, id: string): Promise<LibraryEntryEntity> {
    const entry = await this.entries.findOne({ where: { id, userId }, relations: { item: true } });

    if (!entry) {
      throw new NotFoundException('That library entry');
    }

    return entry;
  }
}
