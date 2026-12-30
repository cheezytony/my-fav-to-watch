import { PasskeyEntity } from '../auth/passkeys/passkey.entity.js';
import { RefreshTokenEntity } from '../auth/refresh-token.entity.js';
import { FriendshipEntity } from '../friends/friendship.entity.js';
import { GroupMemberEntity } from '../groups/group-member.entity.js';
import { GroupEntity } from '../groups/group.entity.js';
import { LibraryEntryEntity } from '../library/library-entry.entity.js';
import { MediaItemEntity } from '../media/media-item.entity.js';
import { NotificationEntity } from '../notifications/notification.entity.js';
import { PlaylistItemEntity } from '../playlists/playlist-item.entity.js';
import { PlaylistMemberEntity } from '../playlists/playlist-member.entity.js';
import { PlaylistEntity } from '../playlists/playlist.entity.js';
import { ReviewRequestEntity } from '../reviews/review-request.entity.js';
import { PushSubscriptionEntity } from '../schedule/push/push-subscription.entity.js';
import { ScheduleSettingsEntity } from '../schedule/schedule-settings.entity.js';
import { SeriesPlanEntity } from '../schedule/series-plan.entity.js';
import { WatchEventEntity } from '../schedule/watch-event.entity.js';
import { SubscriptionEntity } from '../subscriptions/subscription.entity.js';
import { UpdateEventEntity } from '../subscriptions/update-event.entity.js';
import { UserEntity } from '../users/user.entity.js';

/** Listed by hand rather than by glob, so the serverless bundle needs no file scanning. */
export const ENTITIES = [
  UserEntity,
  RefreshTokenEntity,
  PasskeyEntity,
  MediaItemEntity,
  LibraryEntryEntity,
  PlaylistEntity,
  PlaylistMemberEntity,
  PlaylistItemEntity,
  GroupEntity,
  GroupMemberEntity,
  NotificationEntity,
  ReviewRequestEntity,
  FriendshipEntity,
  ScheduleSettingsEntity,
  SeriesPlanEntity,
  WatchEventEntity,
  PushSubscriptionEntity,
  SubscriptionEntity,
  UpdateEventEntity,
];
