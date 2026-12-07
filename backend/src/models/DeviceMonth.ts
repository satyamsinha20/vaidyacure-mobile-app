import mongoose, { Model, Schema } from 'mongoose';

/**
 * Which app installs were used in which month (India month, "YYYY-MM"), for the
 * dashboard's "Active users". `device` is the app's random install id (no personal data).
 */
export interface IDeviceMonth {
  month: string;
  device: string;
  lastSeenAt: Date;
}

const DeviceMonthSchema = new Schema<IDeviceMonth>(
  {
    month: { type: String, required: true },
    device: { type: String, required: true, maxlength: 64 },
    lastSeenAt: { type: Date, required: true },
  },
  { versionKey: false }
);

DeviceMonthSchema.index({ month: 1, device: 1 }, { unique: true });

export const DeviceMonth: Model<IDeviceMonth> = mongoose.models.DeviceMonth || mongoose.model<IDeviceMonth>('DeviceMonth', DeviceMonthSchema);
