import { Router } from 'express';
import { Types } from 'mongoose';
import { Exercise } from '../models/exercise.js';
import { StatsQuery, parse } from '../validation.js';

export const statsRouter = Router();

interface Totals {
  sessions: number;
  minutes: number;
}

/** Scoreboard numbers: all-time totals, the last 7 days (today included, UTC), and a per-activity split. */
statsRouter.get('/', async (req, res) => {
  const { athlete } = parse(StatsQuery, req.query);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const weekStart = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000);

  // Aggregation pipelines are not cast by Mongoose, so build the ObjectId explicitly from the validated string.
  const match = athlete ? { athlete: new Types.ObjectId(athlete) } : {};
  const totals = { $group: { _id: null, sessions: { $sum: 1 }, minutes: { $sum: '$durationMinutes' } } };

  const [result] = await Exercise.aggregate<{
    allTime: Totals[];
    week: Totals[];
    byActivity: (Totals & { _id: string })[];
  }>([
    { $match: match },
    {
      $facet: {
        allTime: [totals],
        week: [{ $match: { date: { $gte: weekStart } } }, totals],
        byActivity: [
          { $group: { _id: '$activity', sessions: { $sum: 1 }, minutes: { $sum: '$durationMinutes' } } },
          { $sort: { minutes: -1, _id: 1 } },
        ],
      },
    },
  ]);

  const pick = (t?: Totals): Totals => ({ sessions: t?.sessions ?? 0, minutes: t?.minutes ?? 0 });
  res.set('Cache-Control', 'no-store').json({
    allTime: pick(result?.allTime[0]),
    week: pick(result?.week[0]),
    byActivity: (result?.byActivity ?? []).map((a) => ({ activity: a._id, ...pick(a) })),
  });
});
