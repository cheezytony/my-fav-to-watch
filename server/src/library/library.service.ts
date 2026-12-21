import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, type Repository, type SelectQueryBuilder } from 'typeorm';
import { ConflictException, NotFoundException } from '../common/errors/app-exceptions.js';
import { type Page, type PageMeta, pageMeta } from '../common/pagination/pagination.js';
import { MediaItemsService } from '../media/media-items.service.js';
import type { AddEntriesDto, AddEntryDto, UpdateEntryDto } from './dto/library.dto.js';
import { DEFAULT_ENTRY_STATUS, LibraryEntryEntity } from './library-entry.entity.js';
import { type AddEntriesView, type LibraryEntryView, toLibraryEntryView } from './library-entry.view.js';
import type { LibraryFacets, LibraryFilters, LibraryListQuery, LibrarySort } from './library-query.js';

export type LibraryPageMeta = PageMeta &
  Pick<LibraryListQuery, 'sort' | 'order' | 'filters'> & { facets: LibraryFacets };

/** How many genres or countries the facets offer at most. */
const MAX_FACETS = 60;

/** What each sort orders by. Ratings of 0 mean not rated, so they go last either way. */
const SORT_EXPRESSIONS: Record<LibrarySort, { select: string; nulls?: 'NULLS LAST' }> = {
  added: { select: 'entry.createdAt' },
  rating: { select: 'NULLIF(entry.rating, 0)', nulls: 'NULLS LAST' },
  title: { select: 'LOWER(item.title)' },
  year: { select: 'item.year' },
};

const applyFilters = (query: SelectQueryBuilder<LibraryEntryEntity>, filters: LibraryFilters): void => {
  if (filters.kinds?.length) {
    query.andWhere('item.kind IN (:...kinds)', { kinds: filters.kinds });
  }

  if (filters.statuses?.length) {
    query.andWhere('entry.status IN (:...statuses)', { statuses: filters.statuses });
  }

  if (filters.ratings?.length) {
    query.andWhere('entry.rating IN (:...ratings)', { ratings: filters.ratings });
  }

  if (filters.years?.length) {
    const spans = filters.years;

    query.andWhere(
      new Brackets((any) => {
        spans.forEach(({ from, to }, index) => {
          const bounds = [
            ...(from !== undefined ? [`item.year >= :yearFrom${index}`] : []),
            ...(to !== undefined ? [`item.year <= :yearTo${index}`] : []),
          ];

          any.orWhere(`(${bounds.join(' AND ')})`, { [`yearFrom${index}`]: from, [`yearTo${index}`]: to });
        });
      }),
    );
  }

  if (filters.genres?.length) {
    query.andWhere('item.genres && CAST(:genres AS text[])', { genres: filters.genres });
  }

  if (filters.countries?.length) {
    query.andWhere('item.country IN (:...countries)', { countries: filters.countries });
  }
};

@Injectable()
export class LibraryService {
  constructor(
    @InjectRepository(LibraryEntryEntity) private readonly entries: Repository<LibraryEntryEntity>,
    private readonly media: MediaItemsService,
  ) {}

  /**
   * A page of someone's library, filtered and sorted. Ties keep the newest addition first, so pages
   * never repeat or skip an entry. meta.facets lists the genres and countries in the whole library.
   */
  async list(
    userId: string,
    { filters, sort, order }: LibraryListQuery,
    page: Page,
  ): Promise<{ items: LibraryEntryView[]; meta: LibraryPageMeta }> {
    const query = this.entries
      .createQueryBuilder('entry')
      .innerJoinAndSelect('entry.item', 'item')
      .where('entry.userId = :userId', { userId });

    applyFilters(query, filters);

    const { select, nulls } = SORT_EXPRESSIONS[sort];
    const direction = order === 'asc' ? 'ASC' : 'DESC';

    // Each entry has one item, so offset and limit page the rows exactly. The brackets keep a plain
    // column such as entry.createdAt from being read as that column, which would leave it off the entity.
    query
      .addSelect(`(${select})`, 'sort_key')
      .orderBy('sort_key', direction, nulls)
      .addOrderBy('entry.createdAt', 'DESC')
      .addOrderBy('entry.id', 'DESC')
      .offset(page.skip)
      .limit(page.pageSize);

    const [[rows, total], facets] = await Promise.all([query.getManyAndCount(), this.facets(userId)]);

    return { items: rows.map(toLibraryEntryView), meta: { ...pageMeta(page, total), sort, order, filters, facets } };
  }

  /** The genres and countries across someone's whole library, A to Z. */
  async facets(userId: string): Promise<LibraryFacets> {
    const base = (): SelectQueryBuilder<LibraryEntryEntity> =>
      this.entries
        .createQueryBuilder('entry')
        .innerJoin('entry.item', 'item')
        .where('entry.userId = :userId', { userId });
    const [genres, countries] = await Promise.all([
      base()
        .select('DISTINCT UNNEST(item.genres)', 'value')
        .orderBy('value', 'ASC')
        .limit(MAX_FACETS)
        .getRawMany<{ value: string }>(),
      base()
        .select('DISTINCT item.country', 'value')
        .andWhere('item.country IS NOT NULL')
        .orderBy('value', 'ASC')
        .limit(MAX_FACETS)
        .getRawMany<{ value: string }>(),
    ]);

    return { genres: genres.map((row) => row.value), countries: countries.map((row) => row.value) };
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
        status: input.status ?? DEFAULT_ENTRY_STATUS,
        rating: input.rating ?? 0,
        note: input.note ?? '',
        isPublic: input.isPublic ?? true,
      }),
    );

    return this.get(userId, saved.id);
  }

  /**
   * Adds several titles in one insert, with the same status, rating, note and visibility. A title
   * the library already has, or one that isn't known, doesn't stop the rest: the result says what
   * happened to each pick. Picks are dated a microsecond apart, so the library lists them in the
   * order picked, newest last picked.
   */
  async addMany(userId: string, input: AddEntriesDto): Promise<AddEntriesView> {
    const itemIds = [...new Set(input.itemIds)];
    const known = new Set(await this.media.knownIds(itemIds));
    const failed = itemIds
      .filter((itemId) => !known.has(itemId))
      .map((itemId) => ({ itemId, code: 'UNKNOWN_TITLE', message: 'That title was not found.' }));
    const candidates = itemIds.filter((itemId) => known.has(itemId));
    const present =
      candidates.length === 0
        ? []
        : await this.entries.find({ select: { itemId: true }, where: { userId, itemId: In(candidates) } });
    const have = new Set(present.map((row) => row.itemId));
    const fresh = candidates.filter((itemId) => !have.has(itemId));
    const insertedIds = fresh.length === 0 ? [] : await this.insertEntries(userId, fresh, input);
    const rows =
      insertedIds.length === 0
        ? []
        : await this.entries.find({ where: { userId, id: In(insertedIds) }, relations: { item: true } });
    const byItem = new Map(rows.map((row) => [row.itemId, row]));
    const added = fresh.flatMap((itemId) => {
      const row = byItem.get(itemId);

      return row ? [toLibraryEntryView(row)] : [];
    });
    const alreadyIds = candidates.filter((itemId) => !byItem.has(itemId));

    return { added, alreadyIds, failed };
  }

  /**
   * Inserts what isn't there yet and skips what someone added meanwhile, so a double tap or a second
   * device can't fail the whole add. Gives back the new rows' ids.
   */
  private async insertEntries(
    userId: string,
    itemIds: string[],
    fields: Omit<AddEntriesDto, 'itemIds'>,
  ): Promise<string[]> {
    const result = await this.entries
      .createQueryBuilder()
      .insert()
      .into(LibraryEntryEntity)
      .values(
        itemIds.map((itemId, index) => ({
          userId,
          itemId,
          status: fields.status ?? DEFAULT_ENTRY_STATUS,
          rating: fields.rating ?? 0,
          note: fields.note ?? '',
          isPublic: fields.isPublic ?? true,
          createdAt: () => `now() + interval '${index} microseconds'`,
        })),
      )
      .orIgnore()
      .returning(['id'])
      .execute();

    return (result.raw as { id: string }[]).map((row) => row.id);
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
