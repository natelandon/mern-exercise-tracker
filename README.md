# Splits: a MERN training log

Log workouts for a small squad, keep a roster, and see the week's minutes on a stadium-style scoreboard.
It's a full MERN app: **MongoDB**, **Express 5**, **React 19** and **Node**, written end to end in TypeScript.

**Live demo:** https://mern-exercise-tracker-xi.vercel.app (Vercel + MongoDB Atlas, seeded with demo data)

![Training log with scoreboard and session lanes](docs/screenshots/log.png)

| Log a session (with validation) | Roster | Phone |
| --- | --- | --- |
| ![Session form showing inline errors](docs/screenshots/form-errors.png) | ![Athlete roster table and add form](docs/screenshots/athletes.png) | ![Training log at 375 px wide](docs/screenshots/mobile.png) |

## What it does

- **Training log.** Every session is a "lane" on the track: date, activity, athlete, and duration, newest first. Filter by athlete; the filter lives in the URL, so it's shareable.
- **Scoreboard.** Minutes and sessions for the last 7 days and all time, plus a per-activity split. It's computed in MongoDB with a single `$facet` aggregation.
- **Log, edit, and delete sessions.** Deleting asks first in a native modal `<dialog>`.
- **Roster.** Add athletes (names are unique, ignoring case) and remove them along with their sessions.

## Stack

| Layer | Choice |
| --- | --- |
| Client | React 19, TypeScript 6, Vite 8, React Router 8, TanStack Query 5, self-hosted Barlow fonts |
| API | Express 5 (native async error handling), zod 4 validation, Helmet 8, express-rate-limit 8, CORS allow-list |
| Data | MongoDB 8.2 with Mongoose 9 (`sanitizeFilter`, `strictQuery`, `strict: 'throw'` schemas) |
| Tests | Vitest 5, Supertest with an in-memory MongoDB, Testing Library, axe-core |
| Runtime | Node 26 LTS (runs on 22.22+), Docker Compose for MongoDB or the whole app |

```
client/   React app (Vite). src/pages, src/components, src/lib, src/test
server/   Express API. src/routes, src/models, src/validation.ts, test/
```

## Run it locally

You need **Node 22.22 or newer** (26 LTS recommended, see `.nvmrc`) and **Docker** for MongoDB.

```bash
npm install
```

```bash
cp .env.example server/.env
```

```bash
npm run db:up
```

```bash
npm run seed
```

```bash
npm run dev
```

Open http://localhost:5173. Vite proxies `/api` to the Express server on port 4000. `npm run seed` is optional: it loads three athletes and two weeks of sessions, and it won't touch a database that already has data.

Already running MongoDB yourself, or using Atlas? Skip `db:up` and set `MONGODB_URI` in `server/.env`.

> **macOS note:** the API defaults to port **4000**, not 5000. On macOS, port 5000 belongs to the AirPlay Receiver, which is one reason the original 2020 version wouldn't start on a modern Mac.

### Run the production build in Docker

```bash
docker compose --profile app up --build
```

This builds the client, compiles the API, and serves both from one Node container at http://localhost:4000, next to a MongoDB container. Both ports are bound to `127.0.0.1` only.

### Deploying to Vercel

[`vercel.json`](vercel.json) and [`api/index.ts`](api/index.ts) make `vercel deploy` work as is:

- The client builds to Vercel's CDN. `/api/*` is rewritten to the Express app, which runs as one serverless function.
- Each warm function instance reuses one MongoDB connection with a small pool, so a burst of requests doesn't exhaust Atlas's connection limit. Connection failures are logged by error type only, never with the URI.
- The database comes from the [MongoDB Atlas integration](https://vercel.com/marketplace/mongodbatlas) on the Vercel Marketplace, which injects `MONGODB_URI` into the project. Any MongoDB that accepts connections from Vercel works too.
- Set `CORS_ORIGINS` to the deployment's origin. Static pages get the same CSP and HSTS headers as the API, and the function trusts one proxy hop so rate limits key on the real client IP.

To load the demo data into the deployed database, pull the URI and run the seed against it:

```bash
vercel env pull .env.vercel --environment production
```

```bash
MONGODB_URI="$(grep '^MONGODB_URI=' .env.vercel | cut -d= -f2- | tr -d '"')" npm run seed && rm .env.vercel
```

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API (tsx watch) and client (Vite) together |
| `npm test` | API tests, then UI and accessibility tests |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint (with `jsx-a11y` strict) for both workspaces |
| `npm run build` / `npm start` | Production build; Express serves `client/dist` |
| `npm run db:up` / `npm run db:down` | Start or stop the MongoDB container |

## API

All routes are under `/api` and speak JSON. Validation failures return `400` with a message per field, so the form can show each error next to its input:

```json
{ "error": "Some fields need attention.", "fields": { "durationMinutes": "Duration must be at least 1 minute." } }
```

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/health` | `200` when MongoDB is connected, `503` when it isn't |
| `GET` | `/api/athletes` | Roster with each athlete's session and minute totals |
| `POST` | `/api/athletes` | `{ name }`. `409` if the name is taken |
| `DELETE` | `/api/athletes/:id` | Also deletes that athlete's sessions |
| `GET` | `/api/exercises?athlete=&limit=` | Newest first, `limit` 1 to 200 (default 100) |
| `GET` | `/api/exercises/:id` | |
| `POST` | `/api/exercises` | `{ athlete, activity, description, durationMinutes, date }` |
| `PUT` | `/api/exercises/:id` | Same body as `POST` |
| `DELETE` | `/api/exercises/:id` | |
| `GET` | `/api/stats?athlete=` | `{ allTime, week, byActivity }` |

`activity` is one of `run, ride, swim, row, lift, yoga, walk, other`. `date` is a calendar day (`YYYY-MM-DD`), stored as midnight UTC so it never shifts across time zones.

## Accessibility (WCAG 2.1 AA)

- **Keyboard first.** A skip link comes first in the tab order. Everything is a real `<a>`, `<button>`, or form control. After a route change, focus moves to the new page's `<h1>`.
- **Visible focus** everywhere: a 3 px ring, amber on the dark header and blue on the paper background.
- **Forms** use native constraint validation (`required`, `min`, `max`, `maxlength`, `pattern`), backed by the same rules on the server. Errors appear after interaction, not on page load. Each one is tied to its field with `aria-describedby` and `aria-invalid`, and a failed submit focuses the first bad field. Server-side errors land on the same fields.
- **Announcements** ("Session logged", "Session deleted", errors that appear when you leave a field) go through a single polite live region.
- **Contrast.** Every text colour pair is at least 4.5:1; most are 6:1 or better. The ratios are listed in [`client/src/styles.css`](client/src/styles.css). White text on the header's lane lines stays above 5:1.
- **Reduced motion.** The lane entry animation and the loading bar only run under `prefers-reduced-motion: no-preference`. Forced-colors mode keeps the lane and bar shapes visible.
- **Automated checks.** The UI tests run axe-core (WCAG 2.0/2.1 A and AA, plus best practices) on the log, empty state, form errors, dialog, roster, and 404 page. jsdom can't measure colour, so contrast was also checked with axe in a real browser.

## Security

- **Input validation.** Every body, param, and query string goes through a strict zod schema: unknown keys are rejected, text is trimmed and Unicode-normalised, and numbers and dates are range-checked. Responses are built from an allow-list of fields.
- **NoSQL injection.** Mongoose `sanitizeFilter` and `strictQuery` are on, schemas use `strict: 'throw'`, and Express uses the `simple` query parser, so `?athlete[$ne]=x` stays a literal string. Tests cover operator payloads in bodies and query strings.
- **Headers.** Helmet sets a strict Content Security Policy (`default-src 'self'`, no inline scripts, `frame-ancestors 'none'`), `nosniff`, and a referrer policy, plus HSTS in production. Fonts are self-hosted, so the CSP doesn't need any third-party origins.
- **CORS** is limited to the origins in `CORS_ORIGINS`.
- **Rate limits:** 300 requests a minute per IP across the API, and 60 a minute for writes. Both are configurable.
- **Errors don't leak.** Unexpected errors are logged on the server and returned as a generic `500`. Malformed JSON gets a plain `400`, and bodies over 10 KB get a `413`. The MongoDB URI is never logged.
- **Configuration** comes from environment variables (see [`.env.example`](.env.example)), is validated at startup, and `.env` files are git-ignored.

## Tests

```bash
npm test
```

- **API (35 tests):** CRUD for athletes and sessions, validation messages, duplicate names, NoSQL injection attempts, stats maths, security headers, CORS, rate limiting, oversized and malformed bodies, and generic 500s. They run against a real `mongod` from `mongodb-memory-server`, so `$facet` and the unique index are exercised for real.
- **UI (18 tests):** the main flows against an in-memory fake of the API: browsing and filtering the log, logging a session, edit, delete with confirmation, native and server-side validation, the roster, focus management, and axe checks.

The first `npm install` downloads a MongoDB binary for the API tests, about 100 MB, and caches it.

## What changed from the 2020 version

This started in 2020 as a tutorial-style MERN app (Create React App, React 16, Express 4, Mongoose 5). The 2026 rewrite keeps the MERN shape and modernises everything else. It also fixes bugs that kept the original from working:

- The edit route was `/edit/id` instead of `/edit/:id`, so editing never loaded.
- `GET /users` crashed on errors (`res.json.status`).
- Forms navigated away before the save finished and swallowed errors.
- Mongoose options removed in v6 (`useCreateIndex`) and CRA 3 on modern Node meant it no longer started.
- `backend/node_modules` (1,003 files) was committed. It's gone now.
