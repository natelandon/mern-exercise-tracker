import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { isoDay, startDb, testApp } from './helpers.js';

let db: Awaited<ReturnType<typeof startDb>>;
const app = testApp();

beforeAll(async () => {
  db = await startDb();
});
afterAll(async () => {
  await db.stop();
});
beforeEach(async () => {
  await db.clear();
});

async function addAthlete(name = 'Maya Okafor') {
  const res = await request(app).post('/api/athletes').send({ name }).expect(201);
  return res.body.athlete as { id: string; name: string };
}

function session(athlete: string, overrides: Record<string, unknown> = {}) {
  return {
    athlete,
    activity: 'run',
    description: 'Track intervals',
    durationMinutes: 45,
    date: isoDay(),
    ...overrides,
  };
}

describe('GET /api/health', () => {
  it('reports the database as up', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', db: 'up' });
  });
});

describe('athletes', () => {
  it('creates, lists with totals, and trims/normalises names', async () => {
    const created = await addAthlete('  Maya   Okafor ');
    expect(created.name).toBe('Maya Okafor');
    await request(app).post('/api/exercises').send(session(created.id, { durationMinutes: 30 })).expect(201);

    const res = await request(app).get('/api/athletes').expect(200);
    expect(res.body.athletes).toEqual([{ id: created.id, name: 'Maya Okafor', sessions: 1, minutes: 30 }]);
  });

  it('rejects duplicate names case-insensitively with 409', async () => {
    await addAthlete('Diego Ruiz');
    const res = await request(app).post('/api/athletes').send({ name: 'diego ruiz' }).expect(409);
    expect(res.body.fields.name).toMatch(/already on the roster/);
  });

  it.each([
    [{}, 'name'],
    [{ name: 'A' }, 'name'],
    [{ name: 'x'.repeat(41) }, 'name'],
    [{ name: '<script>' }, 'name'],
    [{ name: 'Ok Name', admin: true }, '_'],
  ])('validates %j', async (body, field) => {
    const res = await request(app).post('/api/athletes').send(body).expect(400);
    expect(res.body.fields).toHaveProperty(field);
  });

  it('deletes an athlete and their sessions', async () => {
    const a = await addAthlete();
    await request(app).post('/api/exercises').send(session(a.id)).expect(201);
    await request(app).delete(`/api/athletes/${a.id}`).expect(204);
    const res = await request(app).get('/api/exercises').expect(200);
    expect(res.body.exercises).toEqual([]);
    await request(app).delete(`/api/athletes/${a.id}`).expect(404);
  });
});

describe('exercises', () => {
  it('runs the full create → read → update → delete cycle', async () => {
    const a = await addAthlete();
    const created = await request(app).post('/api/exercises').send(session(a.id)).expect(201);
    const id = created.body.exercise.id as string;
    expect(created.body.exercise).toEqual({
      id,
      athlete: { id: a.id, name: a.name },
      activity: 'run',
      description: 'Track intervals',
      durationMinutes: 45,
      date: isoDay(),
    });

    const fetched = await request(app).get(`/api/exercises/${id}`).expect(200);
    expect(fetched.body.exercise.id).toBe(id);

    const updated = await request(app)
      .put(`/api/exercises/${id}`)
      .send(session(a.id, { activity: 'swim', durationMinutes: 60, date: isoDay(2) }))
      .expect(200);
    expect(updated.body.exercise).toMatchObject({ activity: 'swim', durationMinutes: 60, date: isoDay(2) });

    await request(app).delete(`/api/exercises/${id}`).expect(204);
    await request(app).get(`/api/exercises/${id}`).expect(404);
  });

  it('lists newest first and filters by athlete', async () => {
    const maya = await addAthlete('Maya');
    const diego = await addAthlete('Diego');
    await request(app).post('/api/exercises').send(session(maya.id, { date: isoDay(3) }));
    await request(app).post('/api/exercises').send(session(diego.id, { date: isoDay(1) }));
    await request(app).post('/api/exercises').send(session(maya.id, { date: isoDay(0) }));

    const all = await request(app).get('/api/exercises').expect(200);
    expect(all.body.exercises.map((e: { date: string }) => e.date)).toEqual([isoDay(0), isoDay(1), isoDay(3)]);

    const mine = await request(app).get('/api/exercises').query({ athlete: maya.id }).expect(200);
    expect(mine.body.exercises).toHaveLength(2);
  });

  it.each([
    ['missing description', { description: '   ' }, 'description'],
    ['zero duration', { durationMinutes: 0 }, 'durationMinutes'],
    ['fractional duration', { durationMinutes: 1.5 }, 'durationMinutes'],
    ['duration as string', { durationMinutes: '45' }, 'durationMinutes'],
    ['too long', { durationMinutes: 1441 }, 'durationMinutes'],
    ['unknown activity', { activity: 'teleport' }, 'activity'],
    ['bad date', { date: '2026-02-30' }, 'date'],
    ['future date', { date: '2999-01-01' }, 'date'],
    ['unknown field', { createdAt: '2020-01-01' }, '_'],
  ])('rejects %s with a field error', async (_label, overrides, field) => {
    const a = await addAthlete();
    const res = await request(app).post('/api/exercises').send(session(a.id, overrides)).expect(400);
    expect(res.body.error).toBe('Some fields need attention.');
    expect(res.body.fields).toHaveProperty(field);
  });

  it('rejects an athlete id that is not on the roster', async () => {
    const res = await request(app)
      .post('/api/exercises')
      .send(session('64b7f0c2a1b2c3d4e5f60718'))
      .expect(400);
    expect(res.body.fields.athlete).toMatch(/roster/);
  });

  it('returns 400 for malformed ids and 404 for unknown ones', async () => {
    await request(app).get('/api/exercises/not-an-id').expect(400);
    await request(app).get('/api/exercises/64b7f0c2a1b2c3d4e5f60718').expect(404);
    await request(app).delete('/api/exercises/64b7f0c2a1b2c3d4e5f60718').expect(404);
  });
});

describe('NoSQL injection', () => {
  it('rejects operator objects in the body', async () => {
    const a = await addAthlete();
    const res = await request(app)
      .post('/api/exercises')
      .send(session(a.id, { athlete: { $gt: '' } }))
      .expect(400);
    expect(res.body.fields).toHaveProperty('athlete');
    await request(app).post('/api/athletes').send({ name: { $ne: null } }).expect(400);
  });

  it('treats bracketed query keys as literals, not operators', async () => {
    const a = await addAthlete();
    await request(app).post('/api/exercises').send(session(a.id)).expect(201);
    // With the extended parser this would become { athlete: { $ne: 'x' } } and match everything.
    const res = await request(app).get('/api/exercises?athlete[$ne]=x').expect(400);
    expect(res.body.fields).toBeDefined();
  });
});

describe('stats', () => {
  it('totals all time, the last 7 days, and per activity', async () => {
    const a = await addAthlete();
    await request(app).post('/api/exercises').send(session(a.id, { durationMinutes: 30, date: isoDay(0) }));
    await request(app).post('/api/exercises').send(session(a.id, { durationMinutes: 20, date: isoDay(6), activity: 'swim' }));
    await request(app).post('/api/exercises').send(session(a.id, { durationMinutes: 50, date: isoDay(7) }));

    const res = await request(app).get('/api/stats').expect(200);
    expect(res.body).toEqual({
      allTime: { sessions: 3, minutes: 100 },
      week: { sessions: 2, minutes: 50 },
      byActivity: [
        { activity: 'run', sessions: 2, minutes: 80 },
        { activity: 'swim', sessions: 1, minutes: 20 },
      ],
    });

    const other = await addAthlete('Someone Else');
    const filtered = await request(app).get('/api/stats').query({ athlete: other.id }).expect(200);
    expect(filtered.body.allTime).toEqual({ sessions: 0, minutes: 0 });
  });
});

describe('hardening', () => {
  it('sets security headers including a CSP', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('allows listed CORS origins only', async () => {
    const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const evil = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('rejects malformed and oversized JSON without leaking parser details', async () => {
    const bad = await request(app)
      .post('/api/athletes')
      .set('Content-Type', 'application/json')
      .send('{"name": ')
      .expect(400);
    expect(bad.body).toEqual({ error: 'Request body must be valid JSON.' });
    await request(app)
      .post('/api/athletes')
      .send({ name: 'x'.repeat(20_000) })
      .expect(413);
  });

  it('hides internal errors behind a generic 500', async () => {
    const logger = { error: vi.fn() };
    const failing = testApp({}, logger);
    const { Athlete } = await import('../src/models/athlete.js');
    const spy = vi.spyOn(Athlete, 'find').mockImplementationOnce(() => {
      throw new Error('connection pool exploded at 10.0.0.12:27017');
    });
    const res = await request(failing).get('/api/athletes').expect(500);
    expect(res.body).toEqual({ error: 'Something went wrong on our side.' });
    expect(JSON.stringify(res.body)).not.toContain('10.0.0.12');
    expect(logger.error).toHaveBeenCalled();
    spy.mockRestore();
  });

  it('rate limits writes separately from reads', async () => {
    const limited = testApp({ writeRateLimitPerMinute: 2 });
    await request(limited).post('/api/athletes').send({ name: 'One One' }).expect(201);
    await request(limited).post('/api/athletes').send({ name: 'Two Two' }).expect(201);
    const res = await request(limited).post('/api/athletes').send({ name: 'Three Three' }).expect(429);
    expect(res.body.error).toMatch(/Too many requests/);
    await request(limited).get('/api/athletes').expect(200);
  });

  it('returns JSON 404s for unknown API routes', async () => {
    const res = await request(app).get('/api/nope').expect(404);
    expect(res.body).toEqual({ error: 'Not found.' });
  });
});
