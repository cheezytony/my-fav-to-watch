import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { AuthGuard, OptionalAuth, UserId, ViewerId } from '../auth/auth.guard.js';
import { type Envelope, ok } from '../common/envelope.js';
import { type PageMeta, toPage } from '../common/pagination/pagination.js';
import { SetEditorDto } from '../common/members/set-editor.dto.js';
import { IdParam } from '../common/validation/id-param.js';
import {
  AddPlaylistItemsDto,
  CreatePlaylistDto,
  PlaylistsQueryDto,
  RemovePlaylistItemsDto,
  ReorderPlaylistItemsDto,
  UpdatePlaylistDto,
} from './dto/playlist.dto.js';
import type { PlaylistView } from './playlist.view.js';
import { PlaylistsService } from './playlists.service.js';

const PLAYLIST = 'That playlist';

@Controller('playlists')
@UseGuards(AuthGuard)
export class PlaylistsController {
  constructor(private readonly playlists: PlaylistsService) {}

  @Get()
  async list(@UserId() userId: string, @Query() query: PlaylistsQueryDto): Promise<Envelope<PlaylistView[], PageMeta>> {
    const { items, meta } = await this.playlists.list(userId, toPage(query, 50));

    return ok(items, meta);
  }

  @Get(':id')
  @OptionalAuth()
  async get(
    @ViewerId() viewerId: string | null,
    @IdParam('id', PLAYLIST) id: string,
  ): Promise<Envelope<PlaylistView, null>> {
    return ok(await this.playlists.get(id, viewerId), null);
  }

  @Post()
  async create(@UserId() userId: string, @Body() body: CreatePlaylistDto): Promise<Envelope<PlaylistView, null>> {
    return ok(await this.playlists.create(userId, body), null);
  }

  @Patch(':id')
  async update(
    @UserId() userId: string,
    @IdParam('id', PLAYLIST) id: string,
    @Body() body: UpdatePlaylistDto,
  ): Promise<Envelope<PlaylistView, null>> {
    return ok(await this.playlists.update(userId, id, body), null);
  }

  @Delete(':id')
  async remove(@UserId() userId: string, @IdParam('id', PLAYLIST) id: string): Promise<Envelope<{ id: string }, null>> {
    return ok(await this.playlists.remove(userId, id), null);
  }

  /** The owner brings back a playlist they deleted: the undo of a delete. */
  @Post(':id/restore')
  @HttpCode(200)
  async restore(@UserId() userId: string, @IdParam('id', PLAYLIST) id: string): Promise<Envelope<PlaylistView, null>> {
    return ok(await this.playlists.restore(userId, id), null);
  }

  @Post(':id/items')
  @HttpCode(200)
  async addItems(
    @UserId() userId: string,
    @IdParam('id', PLAYLIST) id: string,
    @Body() body: AddPlaylistItemsDto,
  ): Promise<Envelope<PlaylistView, null>> {
    return ok(await this.playlists.addItems(userId, id, body.itemIds), null);
  }

  /** Sets the rank of every title at once: the first id becomes #1. */
  @Put(':id/items/order')
  async reorderItems(
    @UserId() userId: string,
    @IdParam('id', PLAYLIST) id: string,
    @Body() body: ReorderPlaylistItemsDto,
  ): Promise<Envelope<PlaylistView, null>> {
    return ok(await this.playlists.reorderItems(userId, id, body.itemIds), null);
  }

  /** Takes several titles out at once; titles not in the playlist are skipped. */
  @Post(':id/items/remove')
  @HttpCode(200)
  async removeItems(
    @UserId() userId: string,
    @IdParam('id', PLAYLIST) id: string,
    @Body() body: RemovePlaylistItemsDto,
  ): Promise<Envelope<PlaylistView, null>> {
    return ok(await this.playlists.removeItems(userId, id, body.itemIds), null);
  }

  @Delete(':id/items/:itemId')
  async removeItem(
    @UserId() userId: string,
    @IdParam('id', PLAYLIST) id: string,
    @Param('itemId') itemId: string,
  ): Promise<Envelope<PlaylistView, null>> {
    return ok(await this.playlists.removeItem(userId, id, itemId), null);
  }

  /** The owner lets a member edit the playlist, or takes that away. */
  @Patch(':id/members/:memberId')
  async setEditor(
    @UserId() userId: string,
    @IdParam('id', PLAYLIST) id: string,
    @IdParam('memberId', 'That member') memberId: string,
    @Body() body: SetEditorDto,
  ): Promise<Envelope<PlaylistView, null>> {
    return ok(await this.playlists.setEditor(userId, id, memberId, body.canEdit), null);
  }

  @Post(':id/invite')
  @HttpCode(200)
  async resetCode(
    @UserId() userId: string,
    @IdParam('id', PLAYLIST) id: string,
  ): Promise<Envelope<PlaylistView, null>> {
    return ok(await this.playlists.resetCode(userId, id), null);
  }
}
