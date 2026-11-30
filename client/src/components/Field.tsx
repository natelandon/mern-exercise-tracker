import { useId, type ReactNode } from 'react';

export interface ControlProps {
  id: string;
  name: string;
  'aria-invalid': 'true' | 'false';
  'aria-describedby'?: string;
  [data: `data-${string}`]: string | undefined;
}

/** Custom messages for native constraint failures, keyed by ValidityState flag. */
export type ValidityMessages = Partial<
  Record<'valueMissing' | 'rangeUnderflow' | 'rangeOverflow' | 'stepMismatch' | 'badInput' | 'tooShort' | 'tooLong', string>
>;

interface FieldProps {
  label: string;
  name: string;
  hint?: string;
  /** Shown when a required field is left empty, e.g. "Choose an athlete." */
  requiredMessage?: string;
  /** Overrides for other constraint failures, e.g. { rangeUnderflow: 'Duration must be at least 1 minute.' } */
  messages?: ValidityMessages;
  error?: string;
  children: (control: ControlProps) => ReactNode;
}

/**
 * Label + control + hint + error. The error is only referenced from aria-describedby while it is shown,
 * and aria-invalid starts as "false" so empty required fields are not announced as invalid on arrival.
 */
export function Field({ label, name, hint, requiredMessage, messages, error, children }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className="field" data-invalid={error ? '' : undefined}>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      ) : null}
      {children({
        id,
        name,
        'data-label': label,
        'data-msg-value-missing': requiredMessage,
        ...Object.fromEntries(
          Object.entries(messages ?? {}).map(([k, v]) => [`data-msg-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, v]),
        ),
        'aria-invalid': error ? 'true' : 'false',
        'aria-describedby': describedBy,
      })}
      {/* A line is always reserved for the error, so a message that appears when the user leaves the
          field can't push the submit button out from under a click that has already started. */}
      <div className="field-error-slot">
        {error ? (
          <p id={errorId} className="field-error">
            <span aria-hidden="true">⚠ </span>
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
