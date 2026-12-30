import { type DynamicModule, Module, type Type } from '@nestjs/common';
import { AccountsUnavailableModule } from './accounts/accounts-unavailable.module.js';
import { AuthModule } from './auth/auth.module.js';
import { TokensModule } from './auth/tokens.module.js';
import { CacheModule } from './cache/cache.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { LoggingModule } from './common/logging/logging.module.js';
import { AppConfigModule } from './config/config.module.js';
import { DatabaseModule } from './database/database.module.js';
import { GroupsModule } from './groups/groups.module.js';
import { HealthController } from './health/health.controller.js';
import { InviteCodesModule } from './invites/invite-codes.module.js';
import { InvitesModule } from './invites/invites.module.js';
import { LibraryModule } from './library/library.module.js';
import { MediaModule } from './media/media.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PeopleModule } from './people/people.module.js';
import { PlaylistsModule } from './playlists/playlists.module.js';
import { ReviewsModule } from './reviews/reviews.module.js';
import { ScheduleModule } from './schedule/schedule.module.js';
import { SubscriptionsModule } from './subscriptions/subscriptions.module.js';
import { UsersModule } from './users/users.module.js';

/** Accounts, libraries, playlists, groups and invites: everything that needs Postgres. */
export const ACCOUNT_MODULES: Type[] = [
  DatabaseModule,
  TokensModule,
  MediaModule,
  InviteCodesModule,
  UsersModule,
  NotificationsModule,
  AuthModule,
  LibraryModule,
  PlaylistsModule,
  GroupsModule,
  InvitesModule,
  PeopleModule,
  ReviewsModule,
  ScheduleModule,
  SubscriptionsModule,
];

export type AppModuleOptions = { accounts?: boolean };

@Module({})
export class AppModule {
  /**
   * Accounts are served only when DATABASE_URL is set. Without it the API still searches the
   * catalog and answers account routes with 503 ACCOUNTS_UNAVAILABLE.
   */
  static forRoot({ accounts = Boolean(process.env.DATABASE_URL?.trim()) }: AppModuleOptions = {}): DynamicModule {
    return {
      module: AppModule,
      imports: [
        AppConfigModule,
        LoggingModule,
        CacheModule,
        CatalogModule,
        ...(accounts ? ACCOUNT_MODULES : [AccountsUnavailableModule]),
      ],
      controllers: [HealthController],
    };
  }
}
