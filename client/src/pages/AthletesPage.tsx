import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Field } from '../components/Field';
import { QueryState } from '../components/QueryState';
import { useAnnounce } from '../lib/announcer';
import { ApiError, api, keys } from '../lib/api';
import { formatNumber, plural } from '../lib/format';
import { useFieldErrors } from '../lib/useFieldErrors';
import { usePageTitle } from '../lib/usePageTitle';
import type { Athlete } from '../types';

export function AthletesPage() {
  usePageTitle('Athletes');
  const athletes = useQuery({ queryKey: keys.athletes, queryFn: api.athletes });
  const queryClient = useQueryClient();
  const announce = useAnnounce();
  const [pendingDelete, setPendingDelete] = useState<Athlete | null>(null);

  const remove = useMutation({
    mutationFn: (id: string) => api.deleteAthlete(id),
    onSuccess: async (_data, id) => {
      const name = athletes.data?.find((a) => a.id === id)?.name ?? 'Athlete';
      await queryClient.invalidateQueries();
      announce(`${name} removed from the roster.`);
      document.querySelector<HTMLElement>('#roster-title')?.focus();
    },
    onError: (err) => announce(`Couldn’t remove the athlete. ${err.message}`),
  });

  return (
    <>
      <div className="page-head">
        <h1 tabIndex={-1}>Athletes</h1>
        <p className="page-lede">The roster. Add everyone who trains with you, then log their sessions.</p>
      </div>

      <div className="two-col">
        <AddAthleteForm />

        <section aria-labelledby="roster-title" className="card">
          <h2 id="roster-title" tabIndex={-1}>
            Roster
          </h2>
          <QueryState
            isPending={athletes.isPending}
            error={athletes.error}
            label="the roster"
            onRetry={() => void athletes.refetch()}
          >
            {athletes.data?.length ? (
              <table className="roster">
                <thead>
                  <tr>
                    <th scope="col">Athlete</th>
                    <th scope="col" className="num">
                      Sessions
                    </th>
                    <th scope="col" className="num">
                      Minutes
                    </th>
                    <th scope="col">
                      <span className="visually-hidden">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {athletes.data.map((a) => (
                    <tr key={a.id}>
                      <th scope="row">
                        <Link to={`/?athlete=${encodeURIComponent(a.id)}`}>{a.name}</Link>
                      </th>
                      <td className="num">{formatNumber(a.sessions)}</td>
                      <td className="num">{formatNumber(a.minutes)}</td>
                      <td className="actions">
                        <button
                          type="button"
                          className="button button-ghost button-small button-danger-text"
                          aria-label={`Remove ${a.name}`}
                          onClick={() => setPendingDelete(a)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="panel-empty-light">Nobody on the roster yet. Add your first athlete.</p>
            )}
          </QueryState>
        </section>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={`Remove ${pendingDelete?.name ?? 'athlete'}?`}
        confirmLabel="Remove athlete"
        busy={remove.isPending}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) remove.mutate(pendingDelete.id);
          setPendingDelete(null);
        }}
      >
        {pendingDelete ? (
          <p>
            This also deletes their {plural(pendingDelete.sessions, 'logged session')}. This can’t be undone.
          </p>
        ) : null}
      </ConfirmDialog>
    </>
  );
}

function AddAthleteForm() {
  const [name, setName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const { errors, formHandlers, showServerErrors, clearErrors } = useFieldErrors();
  const formRef = useRef<HTMLFormElement>(null);
  const queryClient = useQueryClient();
  const announce = useAnnounce();

  const add = useMutation({
    mutationFn: (value: string) => api.addAthlete(value),
    onSuccess: async (athlete) => {
      setName('');
      clearErrors();
      await queryClient.invalidateQueries({ queryKey: keys.athletes });
      announce(`${athlete.name} added to the roster.`);
    },
    onError: (err) => {
      if (err instanceof ApiError && Object.keys(err.fields).length) showServerErrors(formRef.current, err.fields);
      else setFormError(err.message);
    },
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    add.mutate(name);
  }

  return (
    <form ref={formRef} className="card form" onSubmit={onSubmit} aria-labelledby="add-athlete-title" {...formHandlers}>
      <h2 id="add-athlete-title">Add an athlete</h2>
      {formError ? (
        <div className="notice notice-error" role="alert">
          {formError}
        </div>
      ) : null}
      <Field label="Name" name="name" requiredMessage="Enter the athlete’s name." hint="2 to 40 characters." error={errors.name}>
        {(p) => (
          <input
            {...p}
            className="input"
            type="text"
            required
            minLength={2}
            maxLength={40}
            pattern="[\p{L}\p{M}\p{N} .'’_\-]+"
            title="Use letters, numbers, spaces, and . ' _ - only."
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
      </Field>
      <div className="button-row">
        <button type="submit" className="button button-primary" disabled={add.isPending}>
          {add.isPending ? 'Adding…' : 'Add to roster'}
        </button>
      </div>
    </form>
  );
}
