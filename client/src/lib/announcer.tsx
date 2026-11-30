import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

type Announce = (message: string, options?: { delay?: number }) => void;

const AnnouncerContext = createContext<Announce>(() => {});

/**
 * One polite live region for the whole app. Status messages ("Session saved") and field errors that
 * appear on blur are spoken through it, so individual messages never need their own live regions.
 */
export function AnnouncerProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const announce = useCallback<Announce>((text, { delay = 100 } = {}) => {
    clearTimeout(timer.current);
    setMessage('');
    // Clearing first and setting after a beat makes repeated identical messages be read again.
    timer.current = setTimeout(() => setMessage(text), delay);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <AnnouncerContext value={announce}>
      {children}
      <div className="visually-hidden" aria-live="polite" aria-atomic="true" data-testid="announcer">
        {message}
      </div>
    </AnnouncerContext>
  );
}

export const useAnnounce = () => useContext(AnnouncerContext);
