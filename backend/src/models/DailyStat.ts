import mongoose, { Model, Schema } from 'mongoose';

/**
 * Per-day totals for the admin dashboard, by India day ("YYYY-MM-DD"):
 * - `diagnoses`: AI consultations started
 * - `searches`: health searches (text and medicine photo)
 * - `ai`: AI calls (`count`), their cost in provider credits (`value`) and `tokens`
 * - `usage:HH`: devices that used the app in that hour of the day (00–23)
 * One small document per counter per day, kept for good.
 */
export interface IDailyStat {
  day: string;
  key: string;
  count: number;
  value: number;
  tokens: number;
}

const DailyStatSchema = new Schema<IDailyStat>(
  {
    day: { type: String, required: true },
    key: { type: String, required: true },
    count: { type: Number, default: 0 },
    value: { type: Number, default: 0 },
    tokens: { type: Number, default: 0 },
  },
  { versionKey: false }
);

DailyStatSchema.index({ key: 1, day: 1 }, { unique: true });

export const DailyStat: Model<IDailyStat> = mongoose.models.DailyStat || mongoose.model<IDailyStat>('DailyStat', DailyStatSchema);
