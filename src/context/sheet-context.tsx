import { router } from 'expo-router';
import { createContext, type ReactElement, type ReactNode, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { MOTION } from '@/theme';

export type ConfirmRequest = {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** danger: the confirm button removes something. positive: it moves forward. */
  tone: 'danger' | 'positive';
};

export type Notice = {
  title: string;
  body?: string;
  tone: 'success' | 'info' | 'error';
};

export type NotifyOptions = {
  /**
   * Close the current screen first, for a screen whose subject is gone (a deleted playlist).
   * The notice opens once the close transition has settled: opening it mid-close leaves the
   * old screen painted underneath until the notice is dismissed.
   */
  closeCurrent?: boolean;
};

type SheetContextValue = {
  confirm: (request: ConfirmRequest) => Promise<boolean>;
  pendingConfirm: ConfirmRequest | null;
  resolveConfirm: (result: boolean) => void;
  notify: (notice: Notice, options?: NotifyOptions) => void;
  currentNotice: Notice | null;
};

const SheetContext = createContext<SheetContextValue | null>(null);

/**
 * Blocking alerts and notices are bottom sheets in the root stack. This context hands each sheet
 * its content and returns the person's answer to whoever asked.
 */
export const SheetProvider = ({ children }: { children: ReactNode }): ReactElement => {
  const [pendingConfirm, setPendingConfirm] = useState<ConfirmRequest | null>(null);
  const [currentNotice, setCurrentNotice] = useState<Notice | null>(null);
  const resolver = useRef<((result: boolean) => void) | null>(null);

  const confirm = useCallback((request: ConfirmRequest): Promise<boolean> => {
    resolver.current?.(false);
    setPendingConfirm(request);
    router.push('/sheets/confirm');

    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const resolveConfirm = useCallback((result: boolean): void => {
    resolver.current?.(result);
    resolver.current = null;
  }, []);

  const notify = useCallback((notice: Notice, options: NotifyOptions = {}): void => {
    setCurrentNotice(notice);

    if (options.closeCurrent) {
      router.back();
      setTimeout(() => router.push('/sheets/notice'), MOTION.screen.closeMs);

      return;
    }

    router.push('/sheets/notice');
  }, []);

  const value = useMemo(
    () => ({ confirm, pendingConfirm, resolveConfirm, notify, currentNotice }),
    [confirm, pendingConfirm, resolveConfirm, notify, currentNotice],
  );

  return <SheetContext.Provider value={value}>{children}</SheetContext.Provider>;
};

export const useSheets = (): SheetContextValue => {
  const context = useContext(SheetContext);

  if (!context) {
    throw new Error('useSheets must be used inside <SheetProvider>.');
  }

  return context;
};
