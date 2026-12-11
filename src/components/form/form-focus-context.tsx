import { createContext, type ReactElement, type ReactNode, useCallback, useContext, useMemo, useRef } from 'react';

type Focusable = { focus: () => void };

type FormFocusValue = {
  register: (name: string, target: Focusable | null) => void;
  registerSubmit: (target: Focusable | null) => void;
  focusNext: (name: string) => void;
  isLast: (name: string) => boolean;
};

const FormFocusContext = createContext<FormFocusValue | null>(null);

/**
 * Keeps text fields in the order they render. Finishing a field moves focus to the next one,
 * and finishing the last one moves focus to the submit button. Nothing submits by itself.
 */
export const FormFocusProvider = ({ children }: { children: ReactNode }): ReactElement => {
  const order = useRef<string[]>([]);
  const targets = useRef(new Map<string, Focusable>());
  const submit = useRef<Focusable | null>(null);

  const register = useCallback((name: string, target: Focusable | null): void => {
    if (target) {
      targets.current.set(name, target);

      if (!order.current.includes(name)) {
        order.current.push(name);
      }

      return;
    }

    targets.current.delete(name);
    order.current = order.current.filter((entry) => entry !== name);
  }, []);

  const registerSubmit = useCallback((target: Focusable | null): void => {
    submit.current = target;
  }, []);

  const focusNext = useCallback((name: string): void => {
    const index = order.current.indexOf(name);
    const nextName = order.current[index + 1];

    if (nextName) {
      targets.current.get(nextName)?.focus();

      return;
    }

    submit.current?.focus();
  }, []);

  const isLast = useCallback((name: string): boolean => order.current[order.current.length - 1] === name, []);

  const value = useMemo(() => ({ register, registerSubmit, focusNext, isLast }), [register, registerSubmit, focusNext, isLast]);

  return <FormFocusContext.Provider value={value}>{children}</FormFocusContext.Provider>;
};

export const useFormFocus = (): FormFocusValue => {
  const context = useContext(FormFocusContext);

  if (!context) {
    throw new Error('useFormFocus must be used inside <Form>.');
  }

  return context;
};
