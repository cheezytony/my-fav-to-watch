import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { type DataSource, In } from 'typeorm';
import { AppLogger } from '../common/logging/app-logger.js';
import { GroupEntity } from '../groups/group.entity.js';
import { toMediaItemView } from '../media/media-item.js';
import { MediaItemEntity } from '../media/media-item.entity.js';
import { PlaylistEntity } from '../playlists/playlist.entity.js';
import { PushService } from '../schedule/push/push.service.js';
import { UserEntity } from '../users/user.entity.js';
import { toPublicUserView } from '../users/user.view.js';
import type { TargetType, UpdateKind } from './subscription-target.js';
import { UpdateEventEntity } from './update-event.entity.js';
import { STORY_WINDOW_MS, storyText } from './update-story.js';
import type { UpdatesMeta, UpdateStoryView, UpdateTargetView } from './update-story.view.js';
import { SUBSCRIPTION_COVERS, visibleTo } from './visibility.js';

export type NewUpdate = {
  targetType: TargetType;
  targetId: string;
  groupId?: string | null;
  actorId: string;
  kind: UpdateKind;
  itemId?: string | null;
  subjectId?: string | null;
  value?: number | null;
};

/** Rows read to build a feed; older changes than these drop off. */
const FEED_ROWS = 300;
const FEED_STORIES = 50;
const STORY_ITEMS = 6;

/** A subscription sends at most one web push in this time; the feed has the rest. */
const PUSH_QUIET_MINUTES = 10;

type EventRow = {
  id: string;
  target_type: TargetType;
  target_id: string;
  group_id: string | null;
  actor_id: string;
  kind: UpdateKind;
  item_id: string | null;
  subject_id: string | null;
  value: number | null;
  created_at: Date;
};

const DEFAULT_PALETTE: [string, string] = ['#FF4D2E', '#FFC21A'];

const pair = (values: string[] | undefined): [string, string] => [
  values?.[0] ?? DEFAULT_PALETTE[0],
  values?.[1] ?? DEFAULT_PALETTE[1],
];

@Injectable()
export class UpdatesService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly push: PushService,
    private readonly logger: AppLogger,
  ) {}

  /**
   * Keeps changes for subscribers' feeds and sends one web push to each subscriber who may see
   * them. It never fails the change it reports: a failure here is logged and the write stands.
   */
  async record(updates: NewUpdate[]): Promise<void> {
    if (updates.length === 0) {
      return;
    }

    try {
      const result = await this.dataSource
        .getRepository(UpdateEventEntity)
        .createQueryBuilder()
        .insert()
        .values(
          updates.map((update, index) => ({
            targetType: update.targetType,
            targetId: update.targetId,
            groupId: update.groupId ?? null,
            actorId: update.actorId,
            kind: update.kind,
            itemId: update.itemId ?? null,
            subjectId: update.subjectId ?? null,
            value: update.value ?? null,
            // A microsecond apart, so the feed lists several picks in the order made.
            createdAt: () => `now() + interval '${index} microseconds'`,
          })),
        )
        .returning(['id'])
        .execute();

      await this.announce((result.raw as { id: string }[]).map((row) => row.id));
    } catch (error) {
      this.logger.warn({ msg: 'Recording an update failed', err: (error as Error).message }, UpdatesService.name);
    }
  }

  /** The person's feed: changes to what they subscribe to since they subscribed, that they may still see. */
  async feed(userId: string): Promise<{ stories: UpdateStoryView[]; meta: UpdatesMeta }> {
    const rows = await this.visibleRows(userId);
    const seenAt = await this.seenAt(userId);
    const stories = await this.stories(rows, seenAt);

    return { stories, meta: { unread: stories.filter((story) => story.unread).length } };
  }

  /** How many stories are newer than the last time they opened the feed. */
  async unread(userId: string): Promise<number> {
    const seenAt = await this.seenAt(userId);
    const rows = await this.visibleRows(userId);

    return this.group(rows).filter((story) => !seenAt || story[0].created_at > seenAt).length;
  }

  async markSeen(userId: string): Promise<void> {
    await this.dataSource.getRepository(UserEntity).update({ id: userId }, { updatesSeenAt: new Date() });
  }

  private async seenAt(userId: string): Promise<Date | null> {
    const user = await this.dataSource
      .getRepository(UserEntity)
      .findOne({ select: { id: true, updatesSeenAt: true }, where: { id: userId } });

    return user?.updatesSeenAt ?? null;
  }

  private async visibleRows(userId: string): Promise<EventRow[]> {
    return this.dataSource.query<EventRow[]>(
      `WITH "subs" AS (
         SELECT target_type, target_id, created_at FROM "subscriptions" WHERE user_id = $1
       ),
       "matched" AS (
         SELECT e.* FROM "subs" s
         JOIN "update_events" e ON e.target_type = s.target_type AND e.target_id = s.target_id AND e.created_at >= s.created_at
         UNION ALL
         SELECT e.* FROM "subs" s
         JOIN "update_events" e ON s.target_type = 'group' AND e.group_id = s.target_id AND e.created_at >= s.created_at
       )
       SELECT * FROM (
         SELECT DISTINCT ON (e.id) e.* FROM "matched" e WHERE ${visibleTo('$1')} ORDER BY e.id
       ) AS "visible"
       ORDER BY created_at DESC, id DESC
       LIMIT ${FEED_ROWS}`,
      [userId],
    );
  }

  /**
   * Puts changes by one person, of one kind, to one place, within a few hours of each other into
   * one story. Rows come newest first, so each story's first row is its newest.
   */
  private group(rows: EventRow[]): EventRow[][] {
    const stories: EventRow[][] = [];
    const open = new Map<string, EventRow[]>();

    rows.forEach((row) => {
      const key = [row.target_type, row.target_id, row.actor_id, row.kind].join(':');
      const story = row.kind === 'playlist-added' ? undefined : open.get(key);

      if (story && story[0].created_at.getTime() - row.created_at.getTime() <= STORY_WINDOW_MS) {
        story.push(row);

        return;
      }

      const fresh = [row];

      stories.push(fresh);
      open.set(key, fresh);
    });

    return stories.slice(0, FEED_STORIES);
  }

  private async stories(rows: EventRow[], seenAt: Date | null): Promise<UpdateStoryView[]> {
    const grouped = this.group(rows);
    const shown = grouped.flat();
    const userIds = new Set<string>();
    const playlistIds = new Set<string>();
    const groupIds = new Set<string>();
    const itemIds = new Set<string>();

    shown.forEach((row) => {
      userIds.add(row.actor_id);
      ({ library: userIds, playlist: playlistIds, group: groupIds })[row.target_type].add(row.target_id);

      if (row.subject_id) {
        playlistIds.add(row.subject_id);
      }

      if (row.item_id) {
        itemIds.add(row.item_id);
      }
    });

    const manager = this.dataSource.manager;
    const [users, playlists, groups, items] = await Promise.all([
      userIds.size ? manager.getRepository(UserEntity).find({ where: { id: In([...userIds]) } }) : [],
      playlistIds.size ? manager.getRepository(PlaylistEntity).find({ where: { id: In([...playlistIds]) } }) : [],
      groupIds.size ? manager.getRepository(GroupEntity).find({ where: { id: In([...groupIds]) } }) : [],
      itemIds.size ? manager.getRepository(MediaItemEntity).find({ where: { id: In([...itemIds]) } }) : [],
    ]);
    const userById = new Map(users.map((row) => [row.id, row]));
    const playlistById = new Map(playlists.map((row) => [row.id, row]));
    const groupById = new Map(groups.map((row) => [row.id, row]));
    const itemById = new Map(items.map((row) => [row.id, row]));

    const target = (type: TargetType, id: string): UpdateTargetView | null => {
      if (type === 'playlist') {
        const playlist = playlistById.get(id);

        return playlist
          ? { type, id, name: playlist.title, link: `/playlist/${id}`, palette: pair(playlist.palette) }
          : null;
      }

      if (type === 'group') {
        const group = groupById.get(id);

        return group ? { type, id, name: group.name, link: `/group/${id}`, palette: pair(group.palette) } : null;
      }

      const owner = userById.get(id);

      return owner
        ? {
            type,
            id,
            name: owner.name,
            handle: owner.handle,
            link: `/u/${owner.handle}`,
            palette: pair(owner.avatarPalette),
          }
        : null;
    };

    return grouped.flatMap((story): UpdateStoryView[] => {
      const [newest] = story;
      const actor = userById.get(newest.actor_id);
      const place = target(newest.target_type, newest.target_id);

      if (!actor || !place) {
        return [];
      }

      // One story per title: a title added, taken out and added again within the window shows once.
      const seen = new Set<string>();
      const withItems = story.filter((row) => {
        if (!row.item_id || seen.has(row.item_id) || !itemById.has(row.item_id)) {
          return false;
        }

        seen.add(row.item_id);

        return true;
      });
      const subject = newest.subject_id ? playlistById.get(newest.subject_id) : undefined;
      const titles = withItems.map((row) => {
        const item = itemById.get(row.item_id as string) as MediaItemEntity;

        return { item, rating: row.kind === 'rated' ? row.value : null };
      });
      const count = newest.item_id ? titles.length : 1;

      return [
        {
          id: newest.id,
          kind: newest.kind,
          text: storyText({
            kind: newest.kind,
            actorName: actor.name,
            targetName: place.name,
            titles: titles.map(({ item, rating }) => ({
              title: item.title,
              kind: toMediaItemView(item).kind,
              rating,
            })),
            count,
            subjectTitle: subject?.title ?? null,
          }),
          target: place,
          actor: toPublicUserView(actor),
          items: titles.slice(0, STORY_ITEMS).map(({ item, rating }) => ({ item: toMediaItemView(item), rating })),
          count,
          ...(subject ? { subject: { id: subject.id, title: subject.title, link: `/playlist/${subject.id}` } } : {}),
          at: newest.created_at.toISOString(),
          unread: !seenAt || newest.created_at > seenAt,
        },
      ];
    });
  }

  /**
   * Sends one web push to each subscriber who may see these changes and hasn't had one from this
   * subscription in the last few minutes. The changes come from one write, so one sentence fits all.
   */
  private async announce(eventIds: string[]): Promise<void> {
    if (eventIds.length === 0 || !this.push.publicKey()) {
      return;
    }

    const candidates = await this.dataSource.query<{ id: string }[]>(
      `SELECT DISTINCT s.id FROM "update_events" e
       JOIN "subscriptions" s ON ${SUBSCRIPTION_COVERS} AND s.created_at <= e.created_at
       WHERE e.id = ANY($1::uuid[]) AND ${visibleTo('s.user_id')}`,
      [eventIds],
    );

    if (candidates.length === 0) {
      return;
    }

    // Claims the push in the same statement that checks the quiet time, so two writes at once send one.
    const [claimed] = await this.dataSource.query<[{ user_id: string; target_type: TargetType }[], number]>(
      `UPDATE "subscriptions" SET last_pushed_at = now()
       WHERE id = ANY($1::uuid[])
         AND (last_pushed_at IS NULL OR last_pushed_at < now() - interval '${PUSH_QUIET_MINUTES} minutes')
       RETURNING user_id, target_type`,
      [candidates.map((row) => row.id)],
    );
    const userIds = [...new Set(claimed.map((row) => row.user_id))];

    if (userIds.length === 0) {
      return;
    }

    const rows = await this.dataSource.query<EventRow[]>(
      `SELECT * FROM "update_events" WHERE id = ANY($1::uuid[]) ORDER BY created_at DESC`,
      [eventIds],
    );
    const [story] = await this.stories(rows, null);

    if (!story) {
      return;
    }

    const message = {
      title: story.target.type === 'library' ? `${story.target.name}’s library` : story.target.name,
      body: story.text,
      url: story.target.link,
      tag: `updates-${story.target.type}-${story.target.id}`,
    };

    await Promise.all(userIds.map((userId) => this.push.send(userId, message)));
  }
}
