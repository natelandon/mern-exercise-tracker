import { useCallback, useEffect, useRef, useState, type FocusEvent, type FormEvent } from 'react';
import { useAnnounce } from './announcer';

type FieldElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
export type FieldErrors = Record<string, string>;

const isField = (el: EventTarget | null): el is FieldElement =>
  el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;

/** Human messages for native constraint failures, using the field's visible label. */
export function messageFor(el: FieldElement): string {
  const label = el.dataset.label ?? 'This field';
  const v = el.validity;
  const custom = (key: string) => el.dataset[`msg${key}`];
  if (v.valueMissing) return custom('ValueMissing') ?? `${label} is required.`;
  if (v.badInput) return custom('BadInput') ?? `${label} must be a number.`;
  if (v.stepMismatch) return custom('StepMismatch') ?? `${label} must be a whole number.`;
  if (v.rangeUnderflow && 'min' in el) return custom('RangeUnderflow') ?? `${label} must be at least ${el.min}.`;
  if (v.rangeOverflow && 'max' in el) return custom('RangeOverflow') ?? `${label} must be at most ${el.max}.`;
  if (v.tooShort && 'minLength' in el)
    return custom('TooShort') ?? `${label} must be at least ${el.minLength} characters.`;
  if (v.tooLong && 'maxLength' in el) return custom('TooLong') ?? `${label} must be ${el.maxLength} characters or fewer.`;
  if (v.patternMismatch && el.title) return el.title;
  return el.validationMessage || `Check ${label.toLowerCase()}.`;
}

/** :user-invalid matches only after the user has interacted with the field (Baseline since 2023). */
function userInvalid(el: FieldElement): boolean {
  try {
    return el.matches(':user-invalid');
  } catch {
    return !el.validity.valid;
  }
}

/**
 * Wires native constraint validation to visible, announced error messages:
 * - a failed submit fires `invalid` on each bad field; the browser focuses the first one, which reads its error
 * - leaving a field that is now :user-invalid shows its error and announces it once through the live region
 * - editing a field clears its error as soon as it is valid again
 * - server-side field errors can be applied with `showServerErrors`, which focuses the first one
 */
export function useFieldErrors() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const errorsRef = useRef(errors);
  useEffect(() => {
    errorsRef.current = errors;
  }, [errors]);
  const announce = useAnnounce();

  const set = useCallback((name: string, message: string | null) => {
    setErrors((prev) => {
      if ((prev[name] ?? null) === message) return prev;
      const next = { ...prev };
      if (message) next[name] = message;
      else delete next[name];
      return next;
    });
  }, []);

  const formHandlers = {
    onInvalidCapture: (e: FormEvent<HTMLFormElement>) => {
      if (isField(e.target)) set(e.target.name, messageFor(e.target));
    },
    onBlurCapture: (e: FocusEvent<HTMLFormElement>) => {
      const el = e.target;
      if (!isField(el) || !userInvalid(el)) return;
      const message = messageFor(el);
      if (errorsRef.current[el.name] !== message) {
        // Wait for the screen reader to finish announcing the next focused control.
        announce(`${el.dataset.label ?? ''}: ${message}`, { delay: 500 });
      }
      set(el.name, message);
    },
    onChangeCapture: (e: FormEvent<HTMLFormElement>) => {
      const el = e.target;
      if (isField(el) && errorsRef.current[el.name] && el.validity.valid) set(el.name, null);
    },
  };

  const showServerErrors = useCallback((form: HTMLFormElement | null, fields: FieldErrors) => {
    setErrors(fields);
    const first = Object.keys(fields)
      .map((name) => form?.elements.namedItem(name))
      .find((el): el is FieldElement => isField(el as Element | null));
    // Focus after React renders the messages so the field is read with its error.
    requestAnimationFrame(() => first?.focus());
  }, []);

  return { errors, formHandlers, showServerErrors, clearErrors: () => setErrors({}) };
}
