import type { Types } from 'mongoose';

export interface AthleteJson {
  id: string;
  name: string;
}

export interface ExerciseJson {
  id: string;
  athlete: AthleteJson | null;
  activity: string;
  description: string;
  durationMinutes: number;
  date: string; // YYYY-MM-DD
}

interface AthleteLike {
  _id: Types.ObjectId;
  name: string;
}

interface ExerciseLike {
  _id: Types.ObjectId;
  athlete: AthleteLike | Types.ObjectId | null;
  activity: string;
  description: string;
  durationMinutes: number;
  date: Date;
}

export const athleteJson = (a: AthleteLike): AthleteJson => ({ id: a._id.toString(), name: a.name });

/** Whitelist the fields sent to clients so internal fields (e.g. __v) never leak. */
export function exerciseJson(e: ExerciseLike): ExerciseJson {
  const athlete = e.athlete && 'name' in e.athlete ? athleteJson(e.athlete) : null;
  return {
    id: e._id.toString(),
    athlete,
    activity: e.activity,
    description: e.description,
    durationMinutes: e.durationMinutes,
    date: e.date.toISOString().slice(0, 10),
  };
}
