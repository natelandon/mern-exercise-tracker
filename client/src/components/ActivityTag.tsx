import { ACTIVITY_LABEL, type Activity } from '../types';

/** A race-bib style tag. The text carries the meaning; colour only reinforces it. */
export function ActivityTag({ activity }: { activity: Activity }) {
  return (
    <span className={`tag tag-${activity}`} data-activity={activity}>
      {ACTIVITY_LABEL[activity]}
    </span>
  );
}
