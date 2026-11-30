import type { Request } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { HttpError, type FieldErrors } from './errors.js';
import { ACTIVITIES } from './models/exercise.js';

/** Trim, apply Unicode NFC, collapse runs of whitespace, and drop control characters. */
const cleanText = (s: string) =>
  s
    .normalize('NFC')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const ObjectIdString = z
  .string({ error: 'Choose an athlete.' })
  .refine((v) => /^[a-f\d]{24}$/i.test(v) && isValidObjectId(v), 'Choose an athlete.');

export const AthleteInput = z
  .object({
    name: z
      .string({ error: 'Enter a name.' })
      .transform(cleanText)
      .pipe(
        z
          .string()
          .min(2, 'Name must be at least 2 characters.')
          .max(40, 'Name must be 40 characters or fewer.')
          .regex(/^[\p{L}\p{M}\p{N} .'’_-]+$/u, 'Use letters, numbers, spaces, and . \' _ - only.'),
      ),
  })
  .strict();

/** YYYY-MM-DD calendar date, interpreted as a UTC day. */
const CalendarDate = z
  .string({ error: 'Enter a date.' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a date as YYYY-MM-DD.')
  .transform((v, ctx) => {
    const d = new Date(`${v}T00:00:00.000Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) {
      ctx.addIssue({ code: 'custom', message: 'Enter a real calendar date.' });
      return z.NEVER;
    }
    return d;
  })
  .refine((d) => d.getUTCFullYear() >= 2000, 'Date must be in 2000 or later.')
  .refine((d) => d.getTime() <= Date.now() + 24 * 60 * 60 * 1000, 'Date can’t be in the future.');

export const ExerciseInput = z
  .object({
    athlete: ObjectIdString,
    activity: z.enum(ACTIVITIES, { error: 'Choose an activity.' }),
    description: z
      .string({ error: 'Describe the session.' })
      .transform(cleanText)
      .pipe(
        z.string().min(1, 'Describe the session.').max(140, 'Description must be 140 characters or fewer.'),
      ),
    durationMinutes: z
      .number({ error: 'Enter the duration in minutes.' })
      .int('Duration must be a whole number of minutes.')
      .min(1, 'Duration must be at least 1 minute.')
      .max(1440, 'Duration can’t be more than 1,440 minutes (24 hours).'),
    date: CalendarDate,
  })
  .strict();

export const ExerciseListQuery = z
  .object({
    athlete: ObjectIdString.optional(),
    limit: z.coerce.number().int().min(1).max(200).default(100),
  })
  .strict();

export const StatsQuery = z.object({ athlete: ObjectIdString.optional() }).strict();

function toFieldErrors(error: z.ZodError): FieldErrors {
  const fields: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? String(issue.path[0]) : '_';
    // Unknown keys are reported on the object itself; name them without echoing values.
    const message =
      issue.code === 'unrecognized_keys' ? `Unexpected field(s): ${issue.keys.join(', ')}.` : issue.message;
    fields[key] ??= message;
  }
  return fields;
}

/** Parse untrusted input or throw a 400 carrying per-field messages. */
export function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input ?? {});
  if (!result.success) {
    throw new HttpError(400, 'Some fields need attention.', toFieldErrors(result.error));
  }
  return result.data;
}

export function parseIdParam(req: Request, name = 'id'): string {
  const value = req.params[name];
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
    throw new HttpError(400, `Invalid ${name}.`);
  }
  return value;
}
