import { Module } from '@nestjs/common';
import { FriendsModule } from '../friends/friends.module.js';
import { LibraryModule } from '../library/library.module.js';
import { PlaylistsModule } from '../playlists/playlists.module.js';
import { PeopleController } from './people.controller.js';
import { PeopleService } from './people.service.js';

@Module({
  imports: [LibraryModule, PlaylistsModule, FriendsModule],
  controllers: [PeopleController],
  providers: [PeopleService],
})
export class PeopleModule {}
