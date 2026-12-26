import type { PasskeyEntity } from './passkey.entity.js';

/** What the person sees of one of their passkeys. Never the key itself. */
export type PasskeyView = {
  id: string;
  name: string;
  /** True for a passkey synced across their devices by their password manager. */
  synced: boolean;
  createdAt: string;
  lastUsedAt: string | null;
};

export const toPasskeyView = (passkey: PasskeyEntity): PasskeyView => ({
  id: passkey.id,
  name: passkey.name,
  synced: passkey.deviceType === 'multiDevice' || passkey.backedUp,
  createdAt: passkey.createdAt.toISOString(),
  lastUsedAt: passkey.lastUsedAt?.toISOString() ?? null,
});
