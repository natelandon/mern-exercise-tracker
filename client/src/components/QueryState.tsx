import type { ReactNode } from 'react';

interface QueryStateProps {
  isPending: boolean;
  error: Error | null;
  label: string;
  onRetry?: () => void;
  children: ReactNode;
}

/** Shared loading / error states. Loading uses role="status" so it's announced without stealing focus. */
export function QueryState({ isPending, error, label, onRetry, children }: QueryStateProps) {
  if (error) {
    return (
      <div className="notice notice-error" role="alert">
        <p>
          Couldn’t load {label}. {error.message}
        </p>
        {onRetry ? (
          <button type="button" className="button button-ghost" onClick={onRetry}>
            Try again
          </button>
        ) : null}
      </div>
    );
  }
  if (isPending) {
    return (
      <p className="loading" role="status">
        <span className="loading-bar" aria-hidden="true" />
        Loading {label}…
      </p>
    );
  }
  return <>{children}</>;
}
