import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Field } from '../components/Field';
import { QueryState } from '../components/QueryState';
import { ApiError, api, keys } from '../lib/api';
import { todayLocal } from '../lib/format';
import { useFieldErrors } from '../lib/useFieldErrors';
import { usePageTitle } from '../lib/usePageTitle';
import { ACTIVITIES, ACTIVITY_LABEL, type Activity, type Athlete, type ExerciseInput } from '../types';

interface FormValues {
  athlete: string;
  activity: Activity | '';
  description: string;
  durationMinutes: string;
  date: string;
}

/** Create (/sessions/new) and edit (/sessions/:id/edit) share one form. */
export function SessionFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  usePageTitle(editing ? 'Edit session' : 'Log a session');

  const athletes = useQuery({ queryKey: keys.athletes, queryFn: api.athletes });
  const existing = useQuery({
    queryKey: keys.exercise(id ?? ''),
    queryFn: () => api.exercise(id!),
    enabled: editing,
    retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
  });

  const pending = athletes.isPending || (editing && existing.isPending);
  const error = athletes.error ?? (editing ? existing.error : null);

  return (
    <>
      <div className="page-head">
        <h1 tabIndex={-1}>{editing ? 'Edit session' : 'Log a session'}</h1>
        <p className="page-lede">
          {editing ? 'Fix the details and save.' : 'Who trained, what they did, and for how long.'} All fields are
          required.
        </p>
      </div>
      <QueryState isPending={pending} error={error} label={editing ? 'this session' : 'the roster'}>
        {athletes.data && athletes.data.length === 0 ? (
          <div className="empty">
            <p className="empty-title">No athletes on the roster yet.</p>
            <p>
              <Link to="/athletes">Add an athlete</Link> first, then come back to log their session.
            </p>
          </div>
        ) : athletes.data && (!editing || existing.data) ? (
          <SessionForm
            key={id ?? 'new'}
            id={id}
            athletes={athletes.data}
            initial={
              existing.data
                ? {
                    athlete: existing.data.athlete?.id ?? '',
                    activity: existing.data.activity,
                    description: existing.data.description,
                    durationMinutes: String(existing.data.durationMinutes),
                    date: existing.data.date,
                  }
                : {
                    athlete: athletes.data.length === 1 ? athletes.data[0]!.id : '',
                    activity: '',
                    description: '',
                    durationMinutes: '',
                    date: todayLocal(),
                  }
            }
          />
        ) : null}
      </QueryState>
    </>
  );
}

function SessionForm({ id, athletes, initial }: { id?: string; athletes: Athlete[]; initial: FormValues }) {
  const [values, setValues] = useState(initial);
  const [formError, setFormError] = useState<string | null>(null);
  const { errors, formHandlers, showServerErrors } = useFieldErrors();
  const formRef = useRef<HTMLFormElement>(null);
  const formErrorRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = todayLocal();

  const save = useMutation({
    mutationFn: (input: ExerciseInput) => (id ? api.updateExercise(id, input) : api.addExercise(input)),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      await navigate('/', { state: { flash: id ? 'Session updated.' : 'Session logged. Nice work!' } });
    },
    onError: (err) => {
      if (err instanceof ApiError && Object.keys(err.fields).length) {
        showServerErrors(formRef.current, err.fields);
        const unplaced = err.fields._;
        setFormError(unplaced ?? null);
      } else {
        setFormError(err.message);
        requestAnimationFrame(() => formErrorRef.current?.focus());
      }
    },
  });

  const update = (name: keyof FormValues) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [name]: e.target.value }));

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    save.mutate({
      athlete: values.athlete,
      activity: values.activity as Activity,
      description: values.description,
      durationMinutes: Number(values.durationMinutes),
      date: values.date,
    });
  }

  return (
    <form ref={formRef} className="card form" onSubmit={onSubmit} {...formHandlers}>
      {formError ? (
        <div ref={formErrorRef} className="notice notice-error" role="alert" tabIndex={-1}>
          {formError}
        </div>
      ) : null}

      <div className="form-grid">
        <Field label="Athlete" name="athlete" requiredMessage="Choose an athlete." error={errors.athlete}>
          {(p) => (
            <select {...p} className="input" required value={values.athlete} onChange={update('athlete')}>
              <option value="">Choose an athlete</option>
              {athletes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          )}
        </Field>

        <Field label="Activity" name="activity" requiredMessage="Choose an activity." error={errors.activity}>
          {(p) => (
            <select {...p} className="input" required value={values.activity} onChange={update('activity')}>
              <option value="">Choose an activity</option>
              {ACTIVITIES.map((a) => (
                <option key={a} value={a}>
                  {ACTIVITY_LABEL[a]}
                </option>
              ))}
            </select>
          )}
        </Field>

        <div className="span-2">
          <Field
            label="Description"
            name="description" requiredMessage="Describe the session."
            hint="For example: Track intervals, 6 × 800 m. Up to 140 characters."
            error={errors.description}
          >
            {(p) => (
              <input
                {...p}
                className="input"
                type="text"
                required
                maxLength={140}
                autoComplete="off"
                value={values.description}
                onChange={update('description')}
              />
            )}
          </Field>
        </div>

        <Field
          label="Duration"
          name="durationMinutes"
          requiredMessage="Enter the duration in minutes."
          hint="Minutes, 1 to 1,440."
          messages={{
            rangeUnderflow: 'Duration must be at least 1 minute.',
            rangeOverflow: 'Duration can’t be more than 1,440 minutes (24 hours).',
            stepMismatch: 'Duration must be a whole number of minutes.',
            badInput: 'Duration must be a number of minutes.',
          }}
          error={errors.durationMinutes}
        >
          {(p) => (
            <input
              {...p}
              className="input input-number"
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={1440}
              step={1}
              value={values.durationMinutes}
              onChange={update('durationMinutes')}
            />
          )}
        </Field>

        <Field
          label="Date"
          name="date"
          requiredMessage="Enter the date of the session."
          messages={{ rangeUnderflow: 'Date must be in 2000 or later.', rangeOverflow: 'Date can’t be in the future.' }}
          error={errors.date}
        >
          {(p) => (
            <input
              {...p}
              className="input"
              type="date"
              required
              min="2000-01-01"
              max={today}
              value={values.date}
              onChange={update('date')}
            />
          )}
        </Field>
      </div>

      <div className="button-row">
        <Link to="/" className="button button-ghost">
          Cancel
        </Link>
        <button type="submit" className="button button-primary" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : id ? 'Save changes' : 'Log session'}
        </button>
      </div>
    </form>
  );
}
