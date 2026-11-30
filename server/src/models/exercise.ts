import { Schema, model, type InferSchemaType } from 'mongoose';

export const ACTIVITIES = ['run', 'ride', 'swim', 'row', 'lift', 'yoga', 'walk', 'other'] as const;
export type Activity = (typeof ACTIVITIES)[number];

const exerciseSchema = new Schema(
  {
    athlete: { type: Schema.Types.ObjectId, ref: 'Athlete', required: true, index: true },
    activity: { type: String, enum: ACTIVITIES, required: true, default: 'other' },
    description: { type: String, required: true, trim: true, minlength: 1, maxlength: 140 },
    durationMinutes: { type: Number, required: true, min: 1, max: 1440 },
    /** Calendar day of the session, stored as midnight UTC. */
    date: { type: Date, required: true },
  },
  { timestamps: true, strict: 'throw' },
);

exerciseSchema.index({ date: -1, createdAt: -1 });

export type ExerciseDoc = InferSchemaType<typeof exerciseSchema>;
export const Exercise = model('Exercise', exerciseSchema);
