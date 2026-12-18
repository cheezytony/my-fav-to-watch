import type { NotificationEntity } from './notification.entity.js';

export type NotificationView = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  link: string | null;
};

export const toNotificationView = (row: NotificationEntity): NotificationView => ({
  id: row.id,
  title: row.title,
  body: row.body,
  createdAt: row.createdAt.toISOString(),
  read: row.readAt !== null,
  link: row.link,
});
