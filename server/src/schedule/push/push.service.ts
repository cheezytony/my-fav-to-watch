import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import webpush from 'web-push';
import { AppLogger } from '../../common/logging/app-logger.js';
import { AppConfigService } from '../../config/app-config.service.js';
import type { SavePushSubscriptionDto } from './push.dto.js';
import { PushSubscriptionEntity } from './push-subscription.entity.js';

/** What the service worker shows. url is an app route, opened when the notification is tapped. */
export type PushMessage = { title: string; body: string; url: string; tag: string };

/** How long a push service keeps trying a phone that is off: a day, like the ask itself. */
const PUSH_TTL_SECONDS = 24 * 60 * 60;

/** Push services answer 404 or 410 for a browser that dropped the subscription. */
const GONE = new Set([404, 410]);

/**
 * Web push to the browsers someone allowed. It is off unless both VAPID keys are set, and a send
 * that fails never fails the caller: asks also wait in the app.
 */
@Injectable()
export class PushService {
  private readonly vapid: { publicKey: string; privateKey: string; subject: string } | null;

  constructor(
    @InjectRepository(PushSubscriptionEntity) private readonly subscriptions: Repository<PushSubscriptionEntity>,
    private readonly config: AppConfigService,
    private readonly logger: AppLogger,
  ) {
    const publicKey = config.get('VAPID_PUBLIC_KEY');
    const privateKey = config.get('VAPID_PRIVATE_KEY');
    const httpsOrigin = [config.corsOrigins].flat().find((origin) => origin.startsWith('https://'));
    const subject = config.get('VAPID_SUBJECT') ?? httpsOrigin ?? 'mailto:push@example.invalid';

    this.vapid = publicKey && privateKey ? { publicKey, privateKey, subject } : null;
  }

  /** The key browsers subscribe with, or null when push is off on this server. */
  publicKey(): string | null {
    return this.vapid?.publicKey ?? null;
  }

  /** Saves a browser for this person. A browser that someone else signed in on before moves to them. */
  async save(userId: string, input: SavePushSubscriptionDto): Promise<void> {
    const existing = await this.subscriptions.findOne({ where: { endpoint: input.endpoint } });

    if (existing) {
      await this.subscriptions.update(existing.id, { userId, p256dh: input.keys.p256dh, auth: input.keys.auth });

      return;
    }

    await this.subscriptions.insert({
      userId,
      endpoint: input.endpoint,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
    });
  }

  async remove(userId: string, endpoint: string): Promise<void> {
    await this.subscriptions.softDelete({ userId, endpoint });
  }

  /** Sends to every browser the person allowed. Browsers that dropped the subscription are removed. */
  async send(userId: string, message: PushMessage): Promise<number> {
    if (!this.vapid) {
      return 0;
    }

    const targets = await this.subscriptions.find({ where: { userId } });
    const vapidDetails = this.vapid;
    let sent = 0;

    await Promise.all(
      targets.map(async (target) => {
        try {
          await webpush.sendNotification(
            { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
            JSON.stringify(message),
            { TTL: PUSH_TTL_SECONDS, vapidDetails, urgency: 'normal' },
          );
          sent += 1;
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;

          if (status && GONE.has(status)) {
            await this.subscriptions.softDelete(target.id);

            return;
          }

          this.logger.warn({ msg: 'Web push failed', status, err: (error as Error).message }, PushService.name);
        }
      }),
    );

    return sent;
  }
}
