import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useState, type CSSProperties } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { ActivityTag } from '../components/ActivityTag';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { QueryState } from '../components/QueryState';
import { Scoreboard } from '../components/Scoreboard';
import { useAnnounce } from '../lib/announcer';
import { api, keys } from '../lib/api';
import { dateParts, formatDuration } from '../lib/format';
import { usePageTitle } from '../lib/usePageTitle';
import type { Exercise } from '../types';

export function LogPage() {
  usePageTitle('Training log');
  const [params, setParams] = useSearchParams();
  const athleteId = params.get('athlete') ?? undefined;
  const location = useLocation();
  const navigate = useNavigate();
  const flash = (location.state as { flash?: string } | null)?.flash;
  const announce = useAnnounce();
  const queryClient = useQueryClient();
  const filterId = useId();

  const athletes = useQuery({ queryKey: keys.athletes, queryFn: api.athletes });
  const exercises = useQuery({ queryKey: keys.exercises(athleteId), queryFn: () => api.exercises(athleteId) });
  const stats = useQuery({ queryKey: keys.stats(athleteId), queryFn: () => api.stats(athleteId) });

  // Keep the visible confirmation after the router state that carried it is cleared.
  const [shownFlash, setShownFlash] = useState(flash);
  const [pendingDelete, setPendingDelete] = useState<Exercise | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => api.deleteExercise(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      announce('Session deleted.');
      document.querySelector<HTMLElement>('#log-title')?.focus();
    },
    onError: (err) => announce(`Couldn’t delete the session. ${err.message}`),
  });

  useEffect(() => {
    if (!flash) return;
    announce(flash);
    // Drop the one-off message so it doesn't come back on refresh or back-navigation.
    void navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [flash, announce, navigate, location.pathname, location.search]);

  const selected = athletes.data?.find((a) => a.id === athleteId);
  const who = selected?.name ?? 'Whole squad';

  return (
    <>
      <div className="page-head">
        <h1 tabIndex={-1}>Training log</h1>
        <p className="page-lede">Every session, newest first. Filter by athlete to see one person’s splits.</p>
      </div>

      {shownFlash ? <p className="notice notice-success">{shownFlash}</p> : null}

      <form className="filter" role="search" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor={filterId} className="field-label">
          Athlete
        </label>
        <select
          id={filterId}
          className="input"
          value={athleteId ?? ''}
          disabled={!athletes.data}
          onChange={(e) => {
            const value = e.target.value;
            setParams(value ? { athlete: value } : {}, { replace: true });
            setShownFlash(undefined);
          }}
        >
          <option value="">Whole squad</option>
          {athletes.data?.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </form>

      <QueryState isPending={stats.isPending} error={stats.error} label="the scoreboard" onRetry={() => void stats.refetch()}>
        {stats.data ? <Scoreboard stats={stats.data} who={who} /> : null}
      </QueryState>

      <section aria-labelledby="log-title" className="log">
        <div className="section-head">
          <h2 id="log-title" tabIndex={-1}>
            Sessions
          </h2>
          {exercises.data ? (
            <p className="section-meta">
              {exercises.data.length} {exercises.data.length === 1 ? 'session' : 'sessions'}
            </p>
          ) : null}
        </div>
        <QueryState
          isPending={exercises.isPending}
          error={exercises.error}
          label="sessions"
          onRetry={() => void exercises.refetch()}
        >
          {exercises.data?.length ? (
            <ol className="lanes">
              {exercises.data.map((exercise, index) => (
                <SessionLane
                  key={exercise.id}
                  exercise={exercise}
                  lane={index + 1}
                  onDelete={() => setPendingDelete(exercise)}
                />
              ))}
            </ol>
          ) : (
            <EmptyLog hasAthletes={Boolean(athletes.data?.length)} filtered={Boolean(athleteId)} />
          )}
        </QueryState>
      </section>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this session?"
        confirmLabel="Delete session"
        busy={remove.isPending}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) remove.mutate(pendingDelete.id);
          setPendingDelete(null);
        }}
      >
        {pendingDelete ? (
          <p>
            {pendingDelete.description} ({formatDuration(pendingDelete.durationMinutes)},{' '}
            {dateParts(pendingDelete.date).long}) will be removed from the log. This can’t be undone.
          </p>
        ) : null}
      </ConfirmDialog>
    </>
  );
}

function SessionLane({ exercise, lane, onDelete }: { exercise: Exercise; lane: number; onDelete: () => void }) {
  const date = dateParts(exercise.date);
  const headingId = useId();
  return (
    <li className={`lane lane-${exercise.activity}`} style={{ '--lane-index': Math.min(lane, 12) } as CSSProperties}>
      <article className="lane-card" aria-labelledby={headingId}>
        <span className="lane-number" aria-hidden="true">
          {String(lane).padStart(2, '0')}
        </span>
        <time className="lane-date" dateTime={exercise.date}>
          <span className="lane-weekday">{date.weekday}</span>
          <span className="lane-day">{date.day}</span>
          <span className="lane-month">{date.month}</span>
        </time>
        <div className="lane-body">
          <h3 id={headingId} className="lane-title">
            {exercise.description}
          </h3>
          <p className="lane-meta">
            <ActivityTag activity={exercise.activity} />
            <span className="lane-athlete">{exercise.athlete?.name ?? 'Former athlete'}</span>
          </p>
        </div>
        <p className="lane-duration">
          <span className="visually-hidden">Duration: </span>
          {formatDuration(exercise.durationMinutes)}
        </p>
        <div className="lane-actions">
          {/* The visible word starts each name (WCAG 2.5.3); the description says which session. */}
          <Link
            className="button button-ghost button-small"
            to={`/sessions/${exercise.id}/edit`}
            aria-label={`Edit ${exercise.description}`}
          >
            Edit
          </Link>
          <button
            type="button"
            className="button button-ghost button-small button-danger-text"
            aria-label={`Delete ${exercise.description}`}
            onClick={onDelete}
          >
            Delete
          </button>
        </div>
      </article>
    </li>
  );
}

function EmptyLog({ hasAthletes, filtered }: { hasAthletes: boolean; filtered: boolean }) {
  if (!hasAthletes) {
    return (
      <div className="empty">
        <p className="empty-title">The track is empty.</p>
        <p>
          Start by <Link to="/athletes">adding an athlete to the roster</Link>, then log their first session.
        </p>
      </div>
    );
  }
  return (
    <div className="empty">
      <p className="empty-title">{filtered ? 'No sessions for this athlete yet.' : 'No sessions logged yet.'}</p>
      <p>
        <Link to="/sessions/new">Log a session</Link> to get on the scoreboard.
      </p>
    </div>
  );
}
