import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, type EntityManager, type Repository } from 'typeorm';
import { NotificationEntity } from './notification.entity.js';
import { toNotificationView, type NotificationView } from './notification.view.js';

export type NewNotification = { userId: string; title: string; body: string; link?: string | null };

const LIST_LIMIT = 50;

@Injectable()
export class NotificationsService {
  constructor(@InjectRepository(NotificationEntity) private readonly notifications: Repository<NotificationEntity>) {}

  async notify(notes: NewNotification[], manager?: EntityManager): Promise<void> {
    if (notes.length === 0) {
      return;
    }

    const repository = manager ? manager.getRepository(NotificationEntity) : this.notifications;

    await repository.insert(
      notes.map((note) => ({
        userId: note.userId,
        title: note.title.slice(0, 120),
        body: note.body.slice(0, 280),
        link: note.link ?? null,
        readAt: null,
      })),
    );
  }

  async list(userId: string): Promise<NotificationView[]> {
    const rows = await this.notifications.find({ where: { userId }, order: { createdAt: 'DESC' }, take: LIST_LIMIT });

    return rows.map(toNotificationView);
  }

  async markAllRead(userId: string): Promise<void> {
    await this.notifications.update({ userId, readAt: IsNull() }, { readAt: new Date() });
  }
}
