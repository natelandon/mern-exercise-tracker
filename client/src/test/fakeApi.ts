import type { Activity, Athlete, Exercise } from '../types';

interface StoredExercise extends Omit<Exercise, 'athlete'> {
  athlete: string;
}

/**
 * A small in-memory stand-in for the Express API, installed as global fetch.
 * It mirrors the real contract (shapes, status codes, field errors) closely enough for UI flows.
 */
export function createFakeApi(seed?: { athletes?: string[]; exercises?: Partial<StoredExercise>[] }) {
  let n = 0;
  const id = () => (++n).toString(16).padStart(24, '0');
  const athletes: { id: string; name: string }[] = (seed?.athletes ?? []).map((name) => ({ id: id(), name }));
  const exercises: StoredExercise[] = (seed?.exercises ?? []).map((e) => ({
    id: id(),
    athlete: e.athlete ?? athletes[0]!.id,
    activity: e.activity ?? 'run',
    description: e.description ?? 'Easy run',
    durationMinutes: e.durationMinutes ?? 30,
    date: e.date ?? '2026-11-20',
  }));
  const calls: { method: string; path: string; body?: unknown }[] = [];
  const failures = new Map<string, { status: number; body: unknown }>();

  const json = (status: number, body?: unknown) =>
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });

  const withAthlete = (e: StoredExercise): Exercise => {
    const a = athletes.find((x) => x.id === e.athlete);
    return { ...e, athlete: a ? { id: a.id, name: a.name } : null };
  };

  const totals = (list: StoredExercise[]) => ({
    sessions: list.length,
    minutes: list.reduce((s, e) => s + e.durationMinutes, 0),
  });

  async function handle(method: string, url: URL, body: unknown): Promise<Response> {
    const path = url.pathname.replace(/^\/api/, '');
    const forced = failures.get(`${method} ${path}`);
    if (forced) return json(forced.status, forced.body);

    if (path === '/athletes' && method === 'GET') {
      const list: Athlete[] = [...athletes]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((a) => ({ ...a, ...totals(exercises.filter((e) => e.athlete === a.id)) }));
      return json(200, { athletes: list });
    }
    if (path === '/athletes' && method === 'POST') {
      const name = String((body as { name?: string }).name ?? '').trim();
      if (athletes.some((a) => a.name.toLowerCase() === name.toLowerCase())) {
        return json(409, { error: 'That athlete is already on the roster.', fields: { name: 'That name is already on the roster.' } });
      }
      const athlete = { id: id(), name };
      athletes.push(athlete);
      return json(201, { athlete: { ...athlete, sessions: 0, minutes: 0 } });
    }
    let m = path.match(/^\/athletes\/(\w+)$/);
    if (m && method === 'DELETE') {
      const i = athletes.findIndex((a) => a.id === m![1]);
      if (i < 0) return json(404, { error: 'Athlete not found.' });
      athletes.splice(i, 1);
      for (let j = exercises.length - 1; j >= 0; j--) if (exercises[j]!.athlete === m[1]) exercises.splice(j, 1);
      return json(204);
    }
    if (path === '/exercises' && method === 'GET') {
      const who = url.searchParams.get('athlete');
      const list = exercises
        .filter((e) => !who || e.athlete === who)
        .sort((a, b) => b.date.localeCompare(a.date))
        .map(withAthlete);
      return json(200, { exercises: list });
    }
    if (path === '/exercises' && method === 'POST') {
      const e = { id: id(), ...(body as Omit<StoredExercise, 'id'>) };
      exercises.push(e);
      return json(201, { exercise: withAthlete(e) });
    }
    m = path.match(/^\/exercises\/(\w+)$/);
    if (m) {
      const e = exercises.find((x) => x.id === m![1]);
      if (!e) return json(404, { error: 'Exercise not found.' });
      if (method === 'GET') return json(200, { exercise: withAthlete(e) });
      if (method === 'PUT') {
        Object.assign(e, body);
        return json(200, { exercise: withAthlete(e) });
      }
      if (method === 'DELETE') {
        exercises.splice(exercises.indexOf(e), 1);
        return json(204);
      }
    }
    if (path === '/stats' && method === 'GET') {
      const who = url.searchParams.get('athlete');
      const list = exercises.filter((e) => !who || e.athlete === who);
      const byActivity = [...new Set(list.map((e) => e.activity))].map((activity: Activity) => ({
        activity,
        ...totals(list.filter((e) => e.activity === activity)),
      }));
      return json(200, { allTime: totals(list), week: totals(list), byActivity });
    }
    return json(404, { error: 'Not found.' });
  }

  const fetchImpl = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const method = (init.method ?? 'GET').toUpperCase();
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path: url.pathname + url.search, body });
    return handle(method, url, body);
  };

  return {
    fetch: fetchImpl,
    athletes,
    exercises,
    calls,
    /** Make the next matching requests fail with this response until cleared. */
    fail(method: string, path: string, status: number, body: unknown) {
      failures.set(`${method} ${path}`, { status, body });
    },
  };
}
