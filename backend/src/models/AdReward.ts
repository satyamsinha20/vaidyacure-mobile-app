import mongoose, { Document, Schema, Model } from 'mongoose';

/**
 * A rewarded ad that Google itself confirmed was watched to the end (AdMob
 * server-side verification). The app can only count an ad it has a record for:
 * `nonce` is the random value the app put in the ad request (AdMob "custom data"),
 * `deviceId` is the app's install id (AdMob "user id").
 */
export interface IAdReward extends Document {
  /** AdMob's id for this reward: the same callback is never counted twice */
  transactionId: string;
  deviceId: string;
  nonce: string;
  adUnit: string;
  /** Set when the app counts this ad towards an unlock */
  claimedAt: Date | null;
  expiresAt: Date;
  createdAt: Date;
}

const AdRewardSchema = new Schema<IAdReward>(
  {
    transactionId: { type: String, required: true, unique: true },
    deviceId: { type: String, required: true },
    nonce: { type: String, required: true },
    adUnit: { type: String, required: true },
    claimedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

AdRewardSchema.index({ deviceId: 1, nonce: 1 });
AdRewardSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AdReward: Model<IAdReward> =
  mongoose.models.AdReward || mongoose.model<IAdReward>('AdReward', AdRewardSchema);
