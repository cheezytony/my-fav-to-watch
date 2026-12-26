import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { Platform } from 'react-native';

/**
 * Passkeys work in the web app for now. The native apps need associated domains (iOS) and
 * assetlinks (Android) plus a native passkey module before they can offer them.
 */
export const canUsePasskeys = (): boolean => Platform.OS === 'web' && browserSupportsWebAuthn();

const BROWSERS: [RegExp, string][] = [
  [/Edg\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];

const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPad|iPod/, 'iOS'],
  [/Android/, 'Android'],
  [/CrOS/, 'ChromeOS'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/Windows/, 'Windows'],
  [/Linux/, 'Linux'],
];

/** A name the person will recognise in their list, such as "Chrome on macOS". */
export const passkeyName = (userAgent: string): string => {
  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1];
  const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1];

  if (browser && system) {
    return `${browser} on ${system}`;
  }

  return browser ?? system ?? 'Passkey';
};

export const currentPasskeyName = (): string => passkeyName(typeof navigator === 'undefined' ? '' : (navigator.userAgent ?? ''));

/** True when the person closed the browser's passkey prompt or it timed out, which needs no message. */
export const isPasskeyCancel = (error: unknown): boolean => {
  const name = (error as { name?: string } | null)?.name;
  const code = (error as { code?: string } | null)?.code;

  return name === 'NotAllowedError' || name === 'AbortError' || code === 'ERROR_CEREMONY_ABORTED';
};

/** What to tell the person when the browser's side of a passkey prompt fails. */
export const passkeyErrorMessage = (error: unknown): string => {
  const code = (error as { code?: string } | null)?.code;
  switch (code) {
    case 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED':
      return 'This device already has a passkey for your account.';
    case 'ERROR_INVALID_DOMAIN':
    case 'ERROR_INVALID_RP_ID':
      return 'Passkeys don’t work on this web address. Open the app at its usual address and try again.';
    case 'ERROR_AUTHENTICATOR_MISSING_DISCOVERABLE_CREDENTIAL_SUPPORT':
      return 'This device or security key can’t hold a passkey. Try another one.';
    default:
      return 'Something went wrong with the passkey. Try again.';
  }
};

/**
 * The line to show after a passkey prompt fails, or null when the person just closed it. Browser
 * failures are Error objects; the API's are plain { code, message } objects with a message to show.
 */
export const describePasskeyFailure = (error: unknown): string | null => {
  if (isPasskeyCancel(error)) {
    return null;
  }

  if (error instanceof Error) {
    return passkeyErrorMessage(error);
  }

  const message = (error as { message?: unknown } | null)?.message;

  return typeof message === 'string' && message ? message : passkeyErrorMessage(error);
};

type ConfirmCopy = { title: string; message: string; confirmLabel: string; cancelLabel: string; tone: 'danger' };

/** The question before removing a passkey. Removing the last way to sign in elsewhere says so plainly. */
export const removePasskeyConfirm = (name: string, isLastWayIn: boolean): ConfirmCopy => ({
  title: `Remove “${name}”?`,
  message: isLastWayIn
    ? 'It’s your only way to sign in on another device. Without it, your profile lives on this device only until you add a passkey or a password again.'
    : 'You won’t be able to sign in with it any more. It may still show in your password manager until you delete it there.',
  confirmLabel: 'Remove passkey',
  cancelLabel: 'Keep it',
  tone: 'danger',
});

/** "Used 3 d ago", "Never used", for the list of passkeys. */
export const passkeyUsage = (lastUsedAt: string | null, now = Date.now()): string => {
  if (!lastUsedAt) {
    return 'Not used to sign in yet';
  }

  const minutes = Math.max(0, Math.round((now - new Date(lastUsedAt).getTime()) / 60000));

  if (minutes < 1) {
    return 'Used just now';
  }

  if (minutes < 60) {
    return `Used ${minutes} min ago`;
  }

  const hours = Math.round(minutes / 60);

  return hours < 24 ? `Used ${hours} h ago` : `Used ${Math.round(hours / 24)} d ago`;
};
