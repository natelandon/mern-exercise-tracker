import type { Athlete, Exercise, ExerciseInput, Stats } from '../types';

/** An API failure with a message that is safe to show, plus optional per-field messages. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers: init.body ? { 'Content-Type': 'application/json', ...init.headers } : init.headers,
    });
  } catch {
    throw new ApiError(0, 'Can’t reach the server. Check your connection and try again.');
  }
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => ({}))) as { error?: string; fields?: Record<string, string> };
  if (!res.ok) {
    throw new ApiError(res.status, body.error ?? 'Something went wrong. Please try again.', body.fields ?? {});
  }
  return body as T;
}

const json = (method: string, data: unknown): RequestInit => ({ method, body: JSON.stringify(data) });

export const api = {
  athletes: () => request<{ athletes: Athlete[] }>('/athletes').then((r) => r.athletes),
  addAthlete: (name: string) =>
    request<{ athlete: Athlete }>('/athletes', json('POST', { name })).then((r) => r.athlete),
  deleteAthlete: (id: string) => request<void>(`/athletes/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  exercises: (athlete?: string) =>
    request<{ exercises: Exercise[] }>(
      `/exercises${athlete ? `?${new URLSearchParams({ athlete })}` : ''}`,
    ).then((r) => r.exercises),
  exercise: (id: string) =>
    request<{ exercise: Exercise }>(`/exercises/${encodeURIComponent(id)}`).then((r) => r.exercise),
  addExercise: (input: ExerciseInput) =>
    request<{ exercise: Exercise }>('/exercises', json('POST', input)).then((r) => r.exercise),
  updateExercise: (id: string, input: ExerciseInput) =>
    request<{ exercise: Exercise }>(`/exercises/${encodeURIComponent(id)}`, json('PUT', input)).then(
      (r) => r.exercise,
    ),
  deleteExercise: (id: string) => request<void>(`/exercises/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  stats: (athlete?: string) => request<Stats>(`/stats${athlete ? `?${new URLSearchParams({ athlete })}` : ''}`),
};

export const keys = {
  athletes: ['athletes'] as const,
  exercises: (athlete?: string) => ['exercises', athlete ?? 'all'] as const,
  exercise: (id: string) => ['exercise', id] as const,
  stats: (athlete?: string) => ['stats', athlete ?? 'all'] as const,
};
