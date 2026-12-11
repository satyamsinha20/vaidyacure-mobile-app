import { AdReward } from '../../models/AdReward.js';
import { UnlockToken } from '../../models/UnlockToken.js';
import { getAiSettings } from '../ai/configStore.js';
import { AD_NONCE } from '../ads/admobSsv.js';
import { DAILY_TTL_MS, incrementCounter, readCounter, resetCounter, today } from '../rateLimit.js';
import { randomToken, sha256 } from '../../utils/secretBox.js';
import { ConsultError } from './modelCall.js';

/**
 * Ad unlocks for free AI doctors (premium doctors are paid from the wallet).
 *
 * - test mode: the app shows Google's test ads and reports each one; the server
 *   still limits how fast ads can be counted.
 * - live mode: real AdMob ads. An ad only counts after Google itself confirmed it
 *   (server-side verification callback, see ads/admobSsv.ts) for this device and
 *   this ad's random nonce, so a modified app cannot unlock without watching.
 */
const TOKEN_TTL_MS = 30 * 60 * 1000;
const AD_MIN_INTERVAL_MS = 5_000;

const issueUnlockToken = async (deviceId: string, method: 'ads_test' | 'ads') => {
  const raw = randomToken(24);
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS);
  await UnlockToken.create({ tokenHash: sha256(raw), deviceId, method, expiresAt });
  return { unlockToken: raw, expiresAt: expiresAt.toISOString() };
};

/** Counts one watched ad; after enough ads, returns a one-time unlock token */
const countWatchedAd = async (deviceId: string, required: number, method: 'ads_test' | 'ads') => {
  const progressKey = `ads:progress:${deviceId}:${today()}`;
  const watched = await incrementCounter(progressKey, DAILY_TTL_MS);
  if (watched < required) return { watched, required, unlockToken: null, expiresAt: null };

  // Every unlock needs a fresh set of ads; there is no daily limit on unlocks
  await resetCounter(progressKey);
  return { watched: required, required, ...(await issueUnlockToken(deviceId, method)) };
};

export const recordAdReward = async (deviceId: string, nonce?: unknown) => {
  const settings = await getAiSettings();
  const required = settings.adsRequired;

  if (settings.adsMode === 'live') {
    if (typeof nonce !== 'string' || !AD_NONCE.test(nonce)) {
      throw new ConsultError(400, 'Please update the app to watch ads.', 'update_app');
    }
    // Claim the reward Google confirmed for this device and this ad (only once)
    const claimed = await AdReward.findOneAndUpdate({ deviceId, nonce, claimedAt: null }, { $set: { claimedAt: new Date() } });
    if (!claimed) {
      // Already counted (the app asked again after a network error): report progress, count nothing
      if (await AdReward.exists({ deviceId, nonce })) {
        return { watched: await readCounter(`ads:progress:${deviceId}:${today()}`), required, unlockToken: null, expiresAt: null };
      }
      // Google's confirmation usually arrives within seconds: the app asks again
      throw new ConsultError(409, 'Checking your ad with Google…', 'reward_pending');
    }
    return countWatchedAd(deviceId, required, 'ads');
  }

  if (settings.adsMode !== 'test') {
    throw new ConsultError(503, 'Ads are not available right now.', 'ads_unavailable');
  }

  // At most one reward per ad length, so a script cannot fake many ads at once
  const slot = Math.floor(Date.now() / AD_MIN_INTERVAL_MS);
  if ((await incrementCounter(`ads:burst:${deviceId}:${slot}`, 60_000)) > 1) {
    throw new ConsultError(429, 'Please watch the full ad.', 'too_fast');
  }
  return countWatchedAd(deviceId, required, 'ads_test');
};
