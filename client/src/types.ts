export const ACTIVITIES = ['run', 'ride', 'swim', 'row', 'lift', 'yoga', 'walk', 'other'] as const;
export type Activity = (typeof ACTIVITIES)[number];

export const ACTIVITY_LABEL: Record<Activity, string> = {
  run: 'Run',
  ride: 'Ride',
  swim: 'Swim',
  row: 'Row',
  lift: 'Lift',
  yoga: 'Yoga',
  walk: 'Walk',
  other: 'Other',
};

export interface Athlete {
  id: string;
  name: string;
  sessions: number;
  minutes: number;
}

export interface Exercise {
  id: string;
  athlete: { id: string; name: string } | null;
  activity: Activity;
  description: string;
  durationMinutes: number;
  date: string; // YYYY-MM-DD
}

export interface ExerciseInput {
  athlete: string;
  activity: Activity;
  description: string;
  durationMinutes: number;
  date: string;
}

export interface Totals {
  sessions: number;
  minutes: number;
}

export interface Stats {
  allTime: Totals;
  week: Totals;
  byActivity: (Totals & { activity: Activity })[];
}
