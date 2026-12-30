import { CreateAccountsAndLibraries1797599275280 } from './1797599275280-create-accounts-and-libraries.js';
import { RankPlaylistItems1797604800000 } from './1797604800000-rank-playlist-items.js';
import { AllowUnwatchedLibraryEntries1797691200000 } from './1797691200000-allow-unwatched-library-entries.js';
import { AddMemberEditors1797780000000 } from './1797780000000-add-member-editors.js';
import { AddPasskeys1797900000000 } from './1797900000000-add-passkeys.js';
import { CapSignInSessions1798300800000 } from './1798300800000-cap-sign-in-sessions.js';
import { AddReviewRequests1798646400000 } from './1798646400000-add-review-requests.js';
import { AddFriendInvites1798654200000 } from './1798654200000-add-friend-invites.js';
import { AddWatchSchedule1798732800000 } from './1798732800000-add-watch-schedule.js';
import { AddAnimeCategory1798740000000 } from './1798740000000-add-anime-category.js';
import { AddSubscriptions1798750000000 } from './1798750000000-add-subscriptions.js';

/** Every migration in order. Listed by hand so the serverless bundle needs no file scanning. */
export const MIGRATIONS = [
  CreateAccountsAndLibraries1797599275280,
  RankPlaylistItems1797604800000,
  AllowUnwatchedLibraryEntries1797691200000,
  AddMemberEditors1797780000000,
  AddPasskeys1797900000000,
  CapSignInSessions1798300800000,
  AddReviewRequests1798646400000,
  AddFriendInvites1798654200000,
  AddWatchSchedule1798732800000,
  AddAnimeCategory1798740000000,
  AddSubscriptions1798750000000,
];
