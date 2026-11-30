/** Per-field messages a client can show next to the matching form control. */
export type FieldErrors = Record<string, string>;

/** An error whose message (and optional field errors) is safe to show to API clients. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly publicMessage: string,
    readonly fields?: FieldErrors,
  ) {
    super(publicMessage);
    this.name = 'HttpError';
  }
}

export const notFound = (what: string) => new HttpError(404, `${what} not found.`);
