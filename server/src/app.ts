import { existsSync } from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import mongoose from 'mongoose';
import type { AppConfig } from './config.js';
import { dbIsReady } from './db.js';
import { HttpError } from './errors.js';
import { athletesRouter } from './routes/athletes.js';
import { exercisesRouter } from './routes/exercises.js';
import { statsRouter } from './routes/stats.js';

export interface AppDeps {
  config: AppConfig;
  /** Absolute path to the built client (client/dist). Served only if it exists. */
  staticDir?: string;
  logger?: Pick<Console, 'error'>;
}

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function createApp({ config, staticDir, logger = console }: AppDeps) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  // Plain string query values only: `?athlete[$ne]=x` stays a literal key instead of becoming an object.
  app.set('query parser', 'simple');

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          'default-src': ["'self'"],
          'script-src': ["'self'"],
          'style-src': ["'self'"],
          'img-src': ["'self'", 'data:'],
          'font-src': ["'self'"],
          'connect-src': ["'self'"],
          'object-src': ["'none'"],
          'base-uri': ["'self'"],
          'frame-ancestors': ["'none'"],
          'form-action': ["'self'"],
          'upgrade-insecure-requests': config.env === 'production' ? [] : null,
        },
      },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      strictTransportSecurity: config.env === 'production',
    }),
  );

  const api = express.Router();

  api.use(
    cors({
      // Same-origin requests carry no Origin header (or the app's own); anything else must be allow-listed.
      origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes(origin)),
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowedHeaders: ['Content-Type'],
      maxAge: 600,
    }),
  );
  const limiterOptions = {
    windowMs: 60_000,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests. Take a breather and try again in a minute.' },
  } as const;
  api.use(rateLimit({ ...limiterOptions, limit: config.rateLimitPerMinute }));
  api.use(
    rateLimit({
      ...limiterOptions,
      limit: config.writeRateLimitPerMinute,
      skip: (req) => !WRITE_METHODS.has(req.method),
      identifier: 'writes',
    }),
  );
  api.use(express.json({ limit: '10kb', strict: true }));
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  api.get('/health', (_req, res) => {
    const db = dbIsReady() ? 'up' : 'down';
    res.status(db === 'up' ? 200 : 503).json({ status: db === 'up' ? 'ok' : 'degraded', db });
  });

  // Fail fast with a clear 503 instead of letting queries buffer until they time out.
  api.use((_req, _res, next) => {
    if (!dbIsReady()) return next(new HttpError(503, 'The database is unavailable. Please try again shortly.'));
    next();
  });

  api.use('/athletes', athletesRouter);
  api.use('/exercises', exercisesRouter);
  api.use('/stats', statsRouter);

  api.all('/{*rest}', () => {
    throw new HttpError(404, 'Not found.');
  });

  app.use('/api', api);

  if (staticDir && existsSync(path.join(staticDir, 'index.html'))) {
    app.use(
      express.static(staticDir, {
        index: false,
        setHeaders: (res, filePath) => {
          // Vite fingerprints everything under assets/, so those files can be cached forever.
          const hashed = filePath.includes(`${path.sep}assets${path.sep}`);
          res.setHeader('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');
        },
      }),
    );
    app.get('/{*spa}', (_req, res) => {
      res.set('Cache-Control', 'no-cache').sendFile(path.join(staticDir, 'index.html'));
    });
  }

  app.use((_req, _res, next) => next(new HttpError(404, 'Not found.')));

  const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
    let error: HttpError;
    if (err instanceof HttpError) {
      error = err;
    } else if (err?.type === 'entity.parse.failed') {
      error = new HttpError(400, 'Request body must be valid JSON.');
    } else if (err?.type === 'entity.too.large') {
      error = new HttpError(413, 'Request body is too large.');
    } else if (err instanceof mongoose.Error.CastError || err instanceof mongoose.Error.StrictModeError) {
      error = new HttpError(400, 'Invalid request.');
    } else {
      // Unexpected: log the detail server-side only. Clients get a generic message, never a stack or driver error.
      logger.error(`[error] ${req.method} ${req.originalUrl}`, err);
      error = new HttpError(500, 'Something went wrong on our side.');
    }
    if (res.headersSent) return;
    res
      .status(error.status)
      .set('Cache-Control', 'no-store')
      .json(error.fields ? { error: error.publicMessage, fields: error.fields } : { error: error.publicMessage });
  };
  app.use(errorHandler);

  return app;
}
