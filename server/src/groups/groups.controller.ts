import { Body, Controller, Delete, Get, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard, OptionalAuth, UserId, ViewerId } from '../auth/auth.guard.js';
import { type Envelope, ok } from '../common/envelope.js';
import { type PageMeta, toPage } from '../common/pagination/pagination.js';
import { IdParam } from '../common/validation/id-param.js';
import { CreateGroupDto, GroupsQueryDto } from './dto/group.dto.js';
import type { GroupView } from './group.view.js';
import { GroupsService } from './groups.service.js';

@Controller('groups')
@UseGuards(AuthGuard)
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Get()
  async list(@UserId() userId: string, @Query() query: GroupsQueryDto): Promise<Envelope<GroupView[], PageMeta>> {
    const { items, meta } = await this.groups.list(userId, toPage(query, 50));

    return ok(items, meta);
  }

  @Get(':id')
  @OptionalAuth()
  async get(
    @ViewerId() viewerId: string | null,
    @IdParam('id', 'That group') id: string,
  ): Promise<Envelope<GroupView, null>> {
    return ok(await this.groups.get(id, viewerId), null);
  }

  @Post()
  async create(@UserId() userId: string, @Body() body: CreateGroupDto): Promise<Envelope<GroupView, null>> {
    return ok(await this.groups.create(userId, body), null);
  }

  @Delete(':id')
  async remove(
    @UserId() userId: string,
    @IdParam('id', 'That group') id: string,
  ): Promise<Envelope<{ id: string }, null>> {
    return ok(await this.groups.remove(userId, id), null);
  }
}
