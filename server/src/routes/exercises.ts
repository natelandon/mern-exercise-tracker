import { Router } from 'express';
import { HttpError, notFound } from '../errors.js';
import { Athlete } from '../models/athlete.js';
import { Exercise } from '../models/exercise.js';
import { exerciseJson } from '../serialize.js';
import { ExerciseInput, ExerciseListQuery, parse, parseIdParam } from '../validation.js';

export const exercisesRouter = Router();

async function assertAthleteExists(id: string): Promise<void> {
  if (!(await Athlete.exists({ _id: id }))) {
    throw new HttpError(400, 'Some fields need attention.', { athlete: 'Choose an athlete from the roster.' });
  }
}

const populateAthlete = { path: 'athlete', select: 'name' } as const;

exercisesRouter.get('/', async (req, res) => {
  const { athlete, limit } = parse(ExerciseListQuery, req.query);
  const exercises = await Exercise.find(athlete ? { athlete } : {})
    .sort({ date: -1, createdAt: -1 })
    .limit(limit)
    .populate(populateAthlete)
    .lean();
  res.json({ exercises: exercises.map(exerciseJson) });
});

exercisesRouter.get('/:id', async (req, res) => {
  const exercise = await Exercise.findById(parseIdParam(req)).populate(populateAthlete).lean();
  if (!exercise) throw notFound('Exercise');
  res.json({ exercise: exerciseJson(exercise) });
});

exercisesRouter.post('/', async (req, res) => {
  const input = parse(ExerciseInput, req.body);
  await assertAthleteExists(input.athlete);
  const created = await Exercise.create(input);
  await created.populate(populateAthlete);
  res.status(201).json({ exercise: exerciseJson(created) });
});

exercisesRouter.put('/:id', async (req, res) => {
  const id = parseIdParam(req);
  const input = parse(ExerciseInput, req.body);
  await assertAthleteExists(input.athlete);
  const updated = await Exercise.findByIdAndUpdate(id, input, { returnDocument: 'after', runValidators: true })
    .populate(populateAthlete)
    .lean();
  if (!updated) throw notFound('Exercise');
  res.json({ exercise: exerciseJson(updated) });
});

exercisesRouter.delete('/:id', async (req, res) => {
  const deleted = await Exercise.findByIdAndDelete(parseIdParam(req));
  if (!deleted) throw notFound('Exercise');
  res.status(204).end();
});
