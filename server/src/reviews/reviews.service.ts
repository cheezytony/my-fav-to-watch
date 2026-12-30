import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { type DataSource, In, type Repository } from 'typeorm';
import { NotFoundException, ValidationFailedException } from '../common/errors/app-exceptions.js';
import { AppLogger } from '../common/logging/app-logger.js';
import { FriendsService } from '../friends/friends.service.js';
import { LibraryEntryEntity } from '../library/library-entry.entity.js';
import { MediaItemsService } from '../media/media-items.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { UserEntity } from '../users/user.entity.js';
import { toPublicUserView } from '../users/user.view.js';
import type { CreateReviewRequestsDto } from './dto/review.dto.js';
import { ReviewRequestEntity } from './review-request.entity.js';
import type { ItemReviewsView, ReviewRequestView, ReviewView } from './review.view.js';

/** A library entry counts as a review once it has a rating or a note. */
export const isReview = (entry: Pick<LibraryEntryEntity, 'rating' | 'note'>): boolean =>
  entry.rating > 0 || entry.note.trim().length > 0;

/** The same test in SQL, for an entry aliased `alias`. */
export const IS_REVIEW_SQL = (alias: string): string => `(${alias}.rating > 0 OR btrim(${alias}.note) <> '')`;

/** The app route of a title's page, which notifications open. */
const titleLink = (itemId: string): string => `/title/${itemId}`;

const firstName = (user: UserEntity): string => user.name.split(' ')[0] || user.handle;

const toReviewView = (entry: LibraryEntryEntity, user: UserEntity, requested: boolean): ReviewView => ({
  entryId: entry.id,
  user: toPublicUserView(user),
  rating: entry.rating,
  note: entry.note,
  status: entry.status,
  isPublic: entry.isPublic,
  reviewedAt: entry.updatedAt.toISOString(),
  requested,
});

const toRequestView = (request: ReviewRequestEntity, user: UserEntity): ReviewRequestView => ({
  id: request.id,
  user: toPublicUserView(user),
  requestedAt: request.createdAt.toISOString(),
});

/** Oldest ask first; asks made together go A to Z by name. */
const byOldest = (a: ReviewRequestView, b: ReviewRequestView): number =>
  a.requestedAt.localeCompare(b.requestedAt) ||
  a.user.name.localeCompare(b.user.name, undefined, { sensitivity: 'base' });

/**
 * Friends' reviews of a title and the asks between friends for them.
 *
 * Who sees a friend's review: it must be on a public library entry, and the friend's profile must
 * be public, unless the viewer asked them for it. Answering an ask shares the review with the asker
 * even from a private profile; a private entry stays private to its writer.
 */
@Injectable()
export class ReviewsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(ReviewRequestEntity) private readonly requests: Repository<ReviewRequestEntity>,
    @InjectRepository(LibraryEntryEntity) private readonly entries: Repository<LibraryEntryEntity>,
    private readonly friends: FriendsService,
    private readonly media: MediaItemsService,
    private readonly notifications: NotificationsService,
    private readonly logger: AppLogger,
  ) {}

  async forItem(viewerId: string, itemId: string): Promise<ItemReviewsView> {
    const [friendIds, sent, received] = await Promise.all([
      this.friends.ids(viewerId),
      this.requests.find({ where: { requesterId: viewerId, itemId } }),
      this.requests.find({ where: { recipientId: viewerId, itemId } }),
    ]);
    const sentTo = new Set(sent.map((request) => request.recipientId));
    const userIds = [
      ...new Set([viewerId, ...friendIds, ...sentTo, ...received.map((request) => request.requesterId)]),
    ];
    const [entries, users] = await Promise.all([
      this.entries.find({ where: { itemId, userId: In([viewerId, ...friendIds, ...sentTo]) } }),
      this.dataSource.getRepository(UserEntity).find({ where: { id: In(userIds) } }),
    ]);
    const userById = new Map(users.map((user) => [user.id, user]));
    const entryByUser = new Map(entries.map((entry) => [entry.userId, entry]));
    const myEntry = entryByUser.get(viewerId);
    const viewer = userById.get(viewerId);

    /** The review this person shows the viewer, if any. */
    const visibleReview = (userId: string): LibraryEntryEntity | undefined => {
      const entry = entryByUser.get(userId);
      const user = userById.get(userId);

      return entry && user && isReview(entry) && entry.isPublic && (user.isProfilePublic || sentTo.has(userId))
        ? entry
        : undefined;
    };

    const friends = [...new Set([...friendIds, ...sentTo])]
      .flatMap((userId) => {
        const entry = visibleReview(userId);
        const user = userById.get(userId);

        return entry && user ? [toReviewView(entry, user, sentTo.has(userId))] : [];
      })
      .sort((a, b) => b.reviewedAt.localeCompare(a.reviewedAt));
    const pending = sent
      .filter((request) => userById.has(request.recipientId) && !visibleReview(request.recipientId))
      .map((request) => toRequestView(request, userById.get(request.recipientId) as UserEntity))
      .sort(byOldest);
    // An ask is answered once the asker can see the review: written, and on a public entry.
    const answered = Boolean(myEntry && isReview(myEntry) && myEntry.isPublic);
    const askedOfMe = answered
      ? []
      : received
          .filter((request) => userById.has(request.requesterId))
          .map((request) => toRequestView(request, userById.get(request.requesterId) as UserEntity))
          .sort(byOldest);

    return {
      itemId,
      myEntryId: myEntry?.id ?? null,
      mine: myEntry && viewer && isReview(myEntry) ? toReviewView(myEntry, viewer, false) : null,
      friends,
      pending,
      askedOfMe,
    };
  }

  /**
   * Asks friends for their review of a title. Someone already asked, or whose review the asker can
   * already see, isn't asked again. Each newly asked friend gets a notification.
   */
  async ask(viewerId: string, { itemId, userIds }: CreateReviewRequestsDto): Promise<ItemReviewsView> {
    const [known] = await this.media.knownIds([itemId]);

    if (!known) {
      throw new NotFoundException('That title', 'UNKNOWN_TITLE');
    }

    const picked = [...new Set(userIds)].filter((id) => id !== viewerId);
    const friendIds = new Set(await this.friends.ids(viewerId));

    if (picked.length === 0 || picked.some((id) => !friendIds.has(id))) {
      throw new ValidationFailedException(
        { userIds: 'You can ask friends only: people you share a playlist or group with.' },
        'Pick friends from the list.',
      );
    }

    const reviewed = await this.entries
      .createQueryBuilder('entry')
      .select('entry.userId', 'userId')
      .where('entry.itemId = :itemId', { itemId })
      .andWhere('entry.userId IN (:...picked)', { picked })
      .andWhere('entry.isPublic = true')
      .andWhere(IS_REVIEW_SQL('entry'))
      .getRawMany<{ userId: string }>();
    const already = new Set(reviewed.map((row) => row.userId));
    const fresh = picked.filter((id) => !already.has(id));

    if (fresh.length > 0) {
      const result = await this.requests
        .createQueryBuilder()
        .insert()
        .into(ReviewRequestEntity)
        .values(fresh.map((recipientId) => ({ requesterId: viewerId, recipientId, itemId, answeredAt: null })))
        .orIgnore()
        .returning(['id'])
        .execute();
      const insertedIds = (result.raw as { id: string }[]).map((row) => row.id);
      const inserted = insertedIds.length ? await this.requests.find({ where: { id: In(insertedIds) } }) : [];
      const askedIds = inserted.map((request) => request.recipientId);

      await this.notifyAsked(viewerId, itemId, askedIds);
    }

    return this.forItem(viewerId, itemId);
  }

  /** The asker cancels an ask, or the person asked turns it down. */
  async remove(viewerId: string, id: string): Promise<{ id: string }> {
    const request = await this.requests.findOne({
      where: [
        { id, requesterId: viewerId },
        { id, recipientId: viewerId },
      ],
    });

    if (!request) {
      throw new NotFoundException('That review request');
    }

    await this.requests.softRemove(request);

    return { id };
  }

  /**
   * Called after someone adds or edits library entries: any ask about those titles that the
   * answer now reaches is marked answered, and the asker hears about it once. Never fails the edit.
   */
  async markAnswered(userId: string, itemIds: string[]): Promise<void> {
    if (itemIds.length === 0) {
      return;
    }

    try {
      const rows: { requester_id: string; item_id: string }[] = await this.dataSource.query(
        `UPDATE review_requests r
         SET answered_at = now(), updated_at = now()
         FROM library_entries e
         WHERE r.recipient_id = $1 AND r.item_id = ANY($2::varchar[])
           AND r.deleted_at IS NULL AND r.answered_at IS NULL
           AND e.user_id = r.recipient_id AND e.item_id = r.item_id AND e.deleted_at IS NULL
           AND e.is_public = true AND ${IS_REVIEW_SQL('e')}
         RETURNING r.requester_id, r.item_id`,
        [userId, [...new Set(itemIds)]],
      );
      // An UPDATE answers [rows, count] through the driver; a plain array otherwise.
      const answered = (Array.isArray(rows[0]) ? rows[0] : rows) as { requester_id: string; item_id: string }[];

      if (answered.length === 0) {
        return;
      }

      const [reviewer, titles] = await Promise.all([
        this.dataSource.getRepository(UserEntity).findOne({ where: { id: userId } }),
        this.titles(answered.map((row) => row.item_id)),
      ]);

      if (!reviewer) {
        return;
      }

      await this.notifications.notify(
        answered.map((row) => ({
          userId: row.requester_id,
          title: `${firstName(reviewer)} reviewed ${titles.get(row.item_id) ?? 'a title you asked about'}`,
          body: 'You asked what they thought. Their review is on the title’s page.',
          link: titleLink(row.item_id),
        })),
      );
    } catch (error) {
      this.logger.warn(
        { msg: 'Could not mark review requests answered', err: (error as Error).message },
        ReviewsService.name,
      );
    }
  }

  private async notifyAsked(viewerId: string, itemId: string, askedIds: string[]): Promise<void> {
    if (askedIds.length === 0) {
      return;
    }

    const [asker, titles] = await Promise.all([
      this.dataSource.getRepository(UserEntity).findOne({ where: { id: viewerId } }),
      this.titles([itemId]),
    ]);
    const title = titles.get(itemId) ?? 'a title';

    if (!asker) {
      return;
    }

    await this.notifications.notify(
      askedIds.map((userId) => ({
        userId,
        title: `${firstName(asker)} asked for your review`,
        body: `What did you think of ${title}? Rate it or leave a note, and ${firstName(asker)} will see it.`,
        link: titleLink(itemId),
      })),
    );
  }

  private async titles(itemIds: string[]): Promise<Map<string, string>> {
    const found = await Promise.all([...new Set(itemIds)].map((id) => this.media.find(id)));

    return new Map(found.flatMap((item) => (item ? [[item.id, item.title] as const] : [])));
  }
}
