import { Schema, model, type InferSchemaType } from 'mongoose';

const athleteSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 40 },
  },
  {
    timestamps: true,
    strict: 'throw', // a write with a path outside the schema is a bug: fail loudly
    collation: { locale: 'en', strength: 2 }, // case-insensitive matching and uniqueness
  },
);

athleteSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export type AthleteDoc = InferSchemaType<typeof athleteSchema>;
export const Athlete = model('Athlete', athleteSchema);
