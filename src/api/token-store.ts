/**
 * Holds the current tokens for the axios interceptors. The auth context owns the session and keeps
 * this in step; it is not app state, only what the HTTP layer needs to sign requests.
 */
type Tokens = { token: string | null; refreshToken: string | null };

let tokens: Tokens = { token: null, refreshToken: null };
let onSessionExpired: (() => void) | null = null;

export const getTokens = (): Tokens => tokens;

export const setTokens = (next: Tokens): void => {
  tokens = next;
};

export const setSessionExpiredHandler = (handler: (() => void) | null): void => {
  onSessionExpired = handler;
};

export const notifySessionExpired = (): void => {
  onSessionExpired?.();
};
