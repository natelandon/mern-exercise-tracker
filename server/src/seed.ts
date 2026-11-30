/** Loads a small demo roster and a few weeks of sessions. Refuses to touch a non-empty database. */
import { loadConfig } from './config.js';
import { connectDb, disconnectDb } from './db.js';
import { Athlete } from './models/athlete.js';
import { Exercise, type Activity } from './models/exercise.js';

const config = loadConfig();
await connectDb(config.mongodbUri);

if ((await Athlete.estimatedDocumentCount()) > 0 || (await Exercise.estimatedDocumentCount()) > 0) {
  console.log('[seed] database already has data; nothing changed.');
  await disconnectDb();
  process.exit(0);
}

const athletes = await Athlete.create([{ name: 'Maya Okafor' }, { name: 'Diego Ruiz' }, { name: 'Sam Lindqvist' }]);

const plan: [number, number, Activity, string, number][] = [
  // [athlete index, days ago, activity, description, minutes]
  [0, 0, 'run', 'Track intervals: 6 × 800 m at 5K pace', 52],
  [1, 0, 'lift', 'Lower body: squat 5×5, RDL 3×8', 60],
  [2, 1, 'swim', 'Endurance set, 2,400 m', 45],
  [0, 1, 'yoga', 'Mobility and hip openers', 25],
  [1, 2, 'ride', 'Zone 2 spin, rolling hills', 90],
  [0, 3, 'run', 'Easy recovery run', 35],
  [2, 3, 'row', '5 × 1,000 m, 2 min rest', 40],
  [1, 4, 'run', 'Tempo 3 × 10 min', 50],
  [0, 5, 'lift', 'Upper body push/pull', 55],
  [2, 6, 'walk', 'Hike with the dog', 70],
  [0, 8, 'run', 'Long run, negative split', 95],
  [1, 9, 'swim', 'Technique drills', 30],
  [2, 11, 'ride', 'Hill repeats', 75],
  [0, 13, 'other', 'Pickup basketball', 60],
];

const today = new Date();
today.setUTCHours(0, 0, 0, 0);
await Exercise.create(
  plan.map(([who, daysAgo, activity, description, durationMinutes]) => ({
    athlete: athletes[who]!._id,
    activity,
    description,
    durationMinutes,
    date: new Date(today.getTime() - daysAgo * 86_400_000),
  })),
);

console.log(`[seed] added ${athletes.length} athletes and ${plan.length} sessions.`);
await disconnectDb();
