import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, IsNull, Not, type Repository, type SelectQueryBuilder } from 'typeorm';
import { ConflictException, NotFoundException } from '../common/errors/app-exceptions.js';
import { containsPattern, FOLD_FROM, FOLD_TO, searchWords } from '../common/search/fold-text.js';
import { type Page, type PageMeta, pageMeta } from '../common/pagination/pagination.js';
import { MediaItemsService } from '../media/media-items.service.js';
import { IS_REVIEW_SQL, ReviewsService } from '../reviews/reviews.service.js';
import type { NewUpdate } from '../subscriptions/updates.service.js';
import { UpdatesService } from '../subscriptions/updates.service.js';
import type { AddEntriesDto, AddEntryDto, UpdateEntriesDto, UpdateEntryDto } from './dto/library.dto.js';
import { DEFAULT_ENTRY_STATUS, type EntryStatus, LibraryEntryEntity } from './library-entry.entity.js';
import {
  type AddEntriesView,
  type ChangeEntriesView,
  type LibraryEntryView,
  toLibraryEntryView,
} from './library-entry.view.js';
import { CATALOG_CATEGORIES, type CatalogCategory, type CatalogKind } from '../catalog/catalog-item.js';
import type { LibraryFacets, LibraryFilters, LibraryListQuery, LibrarySort } from './library-query.js';

export type LibraryPageMeta = PageMeta &
  Pick<LibraryListQuery, 'sort' | 'order' | 'filters' | 'q'> & { facets: LibraryFacets };

/** How many titles of each kind a library holds, and how many of its films and shows are anime. */
export type KindCountsView = Record<CatalogCategory, number>;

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
    const kinds = filters.kinds.filter((kind) => kind !== 'anime');
    const anime = filters.kinds.includes('anime');

    query.andWhere(
      new Brackets((any) => {
        if (kinds.length) {
          any.orWhere('item.kind IN (:...kinds)', { kinds });
        }

        if (anime) {
          any.orWhere('item.anime = true');
        }
      }),
    );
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

/** Everything a library search looks in, lower case with accents folded. */
const SEARCHABLE = `translate(lower(concat_ws(' ', item.title, item.creator, item.album, array_to_string(item.cast, ' '), entry.note)), :foldFrom, :foldTo)`;

/** Keeps the entries where every word of the search is found somewhere in SEARCHABLE. */
const applySearch = (query: SelectQueryBuilder<LibraryEntryEntity>, q: string): void => {
  const words = searchWords(q);

  if (words.length === 0) {
    return;
  }

  query.setParameters({ foldFrom: FOLD_FROM, foldTo: FOLD_TO });
  words.forEach((word, index) => {
    query.andWhere(`${SEARCHABLE} LIKE :word${index} ESCAPE '\\'`, { [`word${index}`]: containsPattern(word) });
  });
};

/** Splits picked ids into those found, in the order picked, and those not found. */
const splitPicked = (picked: string[], found: ReadonlySet<string>): ChangeEntriesView => {
  const ids = [...new Set(picked)];

  return { ids: ids.filter((id) => found.has(id)), missingIds: ids.filter((id) => !found.has(id)) };
};

/** A change to someone's library, for whoever follows it. Only public entries are reported. */
const libraryUpdate = (userId: string, kind: NewUpdate['kind'], itemId: string): NewUpdate => ({
  targetType: 'library',
  targetId: userId,
  actorId: userId,
  kind,
  itemId,
});

/** Starting, finishing or putting a title on repeat is news; marking it unwatched again is not. */
const statusUpdate = (userId: string, status: EntryStatus, itemId: string): NewUpdate | null => {
  const kind = ({ 'in-progress': 'started', finished: 'finished', 'on-repeat': 'on-repeat' } as const)[
    status as Exclude<EntryStatus, 'unwatched'>
  ];

  return kind ? libraryUpdate(userId, kind, itemId) : null;
};

@Injectable()
export class LibraryService {
  constructor(
    @InjectRepository(LibraryEntryEntity) private readonly entries: Repository<LibraryEntryEntity>,
    private readonly media: MediaItemsService,
    private readonly reviews: ReviewsService,
    private readonly updates: UpdatesService,
  ) {}

  /**
   * A page of someone's library, filtered and sorted. Ties keep the newest addition first, so pages
   * never repeat or skip an entry. meta.facets lists the genres and countries in the whole library.
   */
  async list(
    userId: string,
    { filters, q, sort, order }: LibraryListQuery,
    page: Page,
  ): Promise<{ items: LibraryEntryView[]; meta: LibraryPageMeta }> {
    const query = this.entries
      .createQueryBuilder('entry')
      .innerJoinAndSelect('entry.item', 'item')
      .where('entry.userId = :userId', { userId });

    applyFilters(query, filters);
    applySearch(query, q);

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

    return { items: rows.map(toLibraryEntryView), meta: { ...pageMeta(page, total), sort, order, filters, q, facets } };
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

  /**
   * How many titles of each kind are in someone's whole library, counted by the database rather than
   * from a page of it. Removed entries don't count. Others see only the public ones.
   */
  async kindCounts(userId: string, includePrivate = true): Promise<KindCountsView> {
    const query = this.entries
      .createQueryBuilder('entry')
      .innerJoin('entry.item', 'item')
      .select('item.kind', 'kind')
      .addSelect('COUNT(*)::int', 'count')
      .addSelect('COUNT(*) FILTER (WHERE item.anime)::int', 'anime')
      .where('entry.userId = :userId', { userId })
      .groupBy('item.kind');

    if (!includePrivate) {
      query.andWhere('entry.isPublic = true');
    }

    const rows = await query.getRawMany<{ kind: CatalogKind; count: number; anime: number }>();
    const counts = Object.fromEntries(CATALOG_CATEGORIES.map((category) => [category, 0])) as KindCountsView;

    rows.forEach(({ kind, count, anime }) => {
      counts[kind] = Number(count);
      counts.anime += Number(anime);
    });

    return counts;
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

  /**
   * The titles someone has reviewed (rated or written a note on), most recently changed first.
   * Others see only the public ones.
   */
  async reviewsForProfile(userId: string, includePrivate: boolean, limit = 50): Promise<LibraryEntryView[]> {
    const query = this.entries
      .createQueryBuilder('entry')
      .innerJoinAndSelect('entry.item', 'item')
      .where('entry.userId = :userId', { userId })
      .andWhere(IS_REVIEW_SQL('entry'))
      .orderBy('entry.updatedAt', 'DESC')
      .addOrderBy('entry.id', 'DESC')
      .limit(limit);

    if (!includePrivate) {
      query.andWhere('entry.isPublic = true');
    }

    return (await query.getMany()).map(toLibraryEntryView);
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

    await this.reviews.markAnswered(userId, [input.itemId]);

    if (saved.isPublic) {
      await this.updates.record([libraryUpdate(userId, 'added', saved.itemId)]);
    }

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

    await this.reviews.markAnswered(userId, [...byItem.keys()]);
    await this.updates.record(
      added.filter((entry) => entry.isPublic).map((entry) => libraryUpdate(userId, 'added', entry.item.id)),
    );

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
    const before = { status: entry.status, rating: entry.rating };

    Object.assign(entry, Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined)));
    await this.entries.save(entry);
    await this.reviews.markAnswered(userId, [entry.itemId]);

    if (entry.isPublic) {
      await this.updates.record(
        [
          entry.status !== before.status ? statusUpdate(userId, entry.status, entry.itemId) : null,
          entry.rating > 0 && entry.rating !== before.rating
            ? { ...libraryUpdate(userId, 'rated', entry.itemId), value: entry.rating }
            : null,
        ].filter((update): update is NewUpdate => update !== null),
      );
    }

    return this.get(userId, id);
  }

  async remove(userId: string, id: string): Promise<{ id: string }> {
    const entry = await this.find(userId, id);

    await this.entries.softRemove(entry);

    return { id };
  }

  /** Removes several entries at once. Ids that aren't in this library are reported, not refused. */
  async removeMany(userId: string, ids: string[]): Promise<ChangeEntriesView> {
    const found = await this.ownedIds(userId, ids);

    if (found.size > 0) {
      await this.entries.softDelete({ userId, id: In([...found]) });
    }

    return splitPicked(ids, found);
  }

  /**
   * Puts removed entries back as they were, with their status, rating, note and date added: the
   * undo of a remove. An entry whose title was added to the library again since stays removed,
   * and comes back in missingIds with ids that were never removed from this library.
   */
  async restoreMany(userId: string, ids: string[]): Promise<ChangeEntriesView> {
    const removed = await this.entries.find({
      select: { id: true, itemId: true },
      where: { userId, id: In([...new Set(ids)]), deletedAt: Not(IsNull()) },
      withDeleted: true,
    });
    const active = removed.length
      ? await this.entries.find({
          select: { itemId: true },
          where: { userId, itemId: In(removed.map((row) => row.itemId)) },
        })
      : [];
    const taken = new Set(active.map((row) => row.itemId));
    const restorable = removed.filter((row) => !taken.has(row.itemId)).map((row) => row.id);

    if (restorable.length > 0) {
      await this.entries.restore({ userId, id: In(restorable) });
    }

    return splitPicked(ids, new Set(restorable));
  }

  /** Gives several entries the same status, such as marking them all watched. */
  async updateMany(userId: string, { ids, status }: UpdateEntriesDto): Promise<ChangeEntriesView> {
    const found = await this.ownedIds(userId, ids);

    if (found.size > 0) {
      const changing = await this.entries.find({
        select: { itemId: true },
        where: { userId, id: In([...found]), status: Not(status), isPublic: true },
      });

      await this.entries.update({ userId, id: In([...found]) }, { status });
      await this.updates.record(
        changing.flatMap((entry) => {
          const update = statusUpdate(userId, status, entry.itemId);

          return update ? [update] : [];
        }),
      );
    }

    return splitPicked(ids, found);
  }

  /** Which of these entry ids are in this person's library. */
  private async ownedIds(userId: string, ids: string[]): Promise<Set<string>> {
    const rows = await this.entries.find({ select: { id: true }, where: { userId, id: In([...new Set(ids)]) } });

    return new Set(rows.map((row) => row.id));
  }

  private async find(userId: string, id: string): Promise<LibraryEntryEntity> {
    const entry = await this.entries.findOne({ where: { id, userId }, relations: { item: true } });

    if (!entry) {
      throw new NotFoundException('That library entry');
    }

    return entry;
  }
}
