import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, UserId } from '../auth/auth.guard.js';
import { type Envelope, ok } from '../common/envelope.js';
import { NotFoundException } from '../common/errors/app-exceptions.js';
import { IdParam } from '../common/validation/id-param.js';
import { CreateReviewRequestsDto } from './dto/review.dto.js';
import type { ItemReviewsView } from './review.view.js';
import { ReviewsService } from './reviews.service.js';

@Controller('reviews')
@UseGuards(AuthGuard)
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  /** The viewer's review of a title, their friends' reviews, and the asks either way. */
  @Get('items/:itemId')
  async forItem(@UserId() userId: string, @Param('itemId') itemId: string): Promise<Envelope<ItemReviewsView, null>> {
    if (!itemId || itemId.length > 48) {
      throw new NotFoundException('That title');
    }

    return ok(await this.reviews.forItem(userId, itemId), null);
  }

  /** Asks friends what they thought of a title. */
  @Post('requests')
  async ask(@UserId() userId: string, @Body() body: CreateReviewRequestsDto): Promise<Envelope<ItemReviewsView, null>> {
    return ok(await this.reviews.ask(userId, body), null);
  }

  /** Cancels an ask the viewer made, or turns down one made of them. */
  @Delete('requests/:id')
  async remove(
    @UserId() userId: string,
    @IdParam('id', 'That review request') id: string,
  ): Promise<Envelope<{ id: string }, null>> {
    return ok(await this.reviews.remove(userId, id), null);
  }
}
