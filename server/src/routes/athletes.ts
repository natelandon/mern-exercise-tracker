import { Router } from 'express';
import { mongo } from 'mongoose';
import { HttpError, notFound } from '../errors.js';
import { Athlete } from '../models/athlete.js';
import { Exercise } from '../models/exercise.js';
import { athleteJson } from '../serialize.js';
import { AthleteInput, parse, parseIdParam } from '../validation.js';

export const athletesRouter = Router();

athletesRouter.get('/', async (_req, res) => {
  const [athletes, counts] = await Promise.all([
    Athlete.find().sort({ name: 1 }).lean(),
    Exercise.aggregate<{ _id: unknown; sessions: number; minutes: number }>([
      { $group: { _id: '$athlete', sessions: { $sum: 1 }, minutes: { $sum: '$durationMinutes' } } },
    ]),
  ]);
  const byId = new Map(counts.map((c) => [String(c._id), c]));
  res.json({
    athletes: athletes.map((a) => ({
      ...athleteJson(a),
      sessions: byId.get(a._id.toString())?.sessions ?? 0,
      minutes: byId.get(a._id.toString())?.minutes ?? 0,
    })),
  });
});

athletesRouter.post('/', async (req, res) => {
  const input = parse(AthleteInput, req.body);
  try {
    const athlete = await Athlete.create(input);
    res.status(201).json({ athlete: { ...athleteJson(athlete), sessions: 0, minutes: 0 } });
  } catch (err) {
    if (err instanceof mongo.MongoServerError && err.code === 11000) {
      throw new HttpError(409, 'That athlete is already on the roster.', {
        name: 'That name is already on the roster.',
      });
    }
    throw err;
  }
});

athletesRouter.delete('/:id', async (req, res) => {
  const id = parseIdParam(req);
  const athlete = await Athlete.findByIdAndDelete(id);
  if (!athlete) throw notFound('Athlete');
  await Exercise.deleteMany({ athlete: athlete._id });
  res.status(204).end();
});
