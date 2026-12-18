/**
 * Holds the current tokens for the axios interceptors. The auth context owns the session and keeps
 * this in step; it is not app state, only what the HTTP layer needs to sign requests.
 */
export type Tokens = { token: string | null; refreshToken: string | null };

type TokensListener = (next: Tokens) => void;

let tokens: Tokens = { token: null, refreshToken: null };
let onSessionExpired: (() => void) | null = null;
let onTokensRefreshed: TokensListener | null = null;

export const getTokens = (): Tokens => tokens;

export const setTokens = (next: Tokens): void => {
  tokens = next;
};

/** Called by the HTTP layer after a refresh, so the session can persist the rotated pair. */
export const replaceRefreshedTokens = (next: Tokens): void => {
  tokens = next;
  onTokensRefreshed?.(next);
};

export const setTokensRefreshedHandler = (handler: TokensListener | null): void => {
  onTokensRefreshed = handler;
};

export const setSessionExpiredHandler = (handler: (() => void) | null): void => {
  onSessionExpired = handler;
};

export const notifySessionExpired = (): void => {
  onSessionExpired?.();
};
