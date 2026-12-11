import crypto from 'crypto';
import { AdReward } from '../../models/AdReward.js';

/**
 * AdMob rewarded ads: server-side verification (SSV).
 *
 * When someone finishes a rewarded ad, Google calls our callback URL with the
 * reward details and an ECDSA signature. Only callbacks signed with one of
 * Google's published keys are stored; the app can then claim that one ad.
 * https://developers.google.com/admob/android/ssv
 */
export const ADMOB_KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json';

const KEYS_MAX_AGE_MS = 24 * 60 * 60 * 1000;
// An unknown key id makes us download the keys again, but not more often than this
const KEYS_MIN_REFETCH_MS = 60 * 1000;
// Unclaimed rewards are kept this long (the app claims within seconds)
const REWARD_TTL_MS = 60 * 60 * 1000;

/** Our rewarded ad unit(s), comma separated; callbacks for any other ad unit are ignored */
const allowedAdUnits = (): string[] =>
  (process.env.ADMOB_REWARDED_AD_UNIT_IDS || 'ca-app-pub-2223719271139945/6166687475')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

// AdMob sends the ad unit as its number ("6166687475"); compare that part of both forms
const unitNumber = (id: string): string => id.split('/').pop() ?? '';
const isOurAdUnit = (adUnit: string): boolean => Boolean(adUnit) && allowedAdUnits().some((id) => unitNumber(id) === unitNumber(adUnit));

let keys = new Map<string, crypto.KeyObject>();
let keysFetchedAt = 0;
let keysFetching: Promise<void> | null = null;

const fetchKeys = async (): Promise<void> => {
  const response = await fetch(ADMOB_KEYS_URL);
  if (!response.ok) throw new Error(`AdMob verifier keys: HTTP ${response.status}`);
  const body = (await response.json()) as { keys?: Array<{ keyId?: number | string; pem?: string }> };
  const next = new Map<string, crypto.KeyObject>();
  for (const key of body.keys ?? []) {
    if (key.keyId === undefined || !key.pem) continue;
    next.set(String(key.keyId), crypto.createPublicKey(key.pem));
  }
  if (!next.size) throw new Error('AdMob verifier keys: none received');
  keys = next;
  keysFetchedAt = Date.now();
};

const getKey = async (keyId: string): Promise<crypto.KeyObject | null> => {
  const age = Date.now() - keysFetchedAt;
  const needsFetch = age > KEYS_MAX_AGE_MS || (!keys.has(keyId) && age > KEYS_MIN_REFETCH_MS);
  if (needsFetch) {
    keysFetching ??= fetchKeys().finally(() => {
      keysFetching = null;
    });
    try {
      await keysFetching;
    } catch (error) {
      // Keep using the keys we already have
      if (!keys.size) throw error;
    }
  }
  return keys.get(keyId) ?? null;
};

/**
 * Checks Google's signature on a callback. `rawQuery` is the query string exactly
 * as received (no decoding): the signed content is everything before "&signature=".
 */
export const verifyAdMobSignature = async (rawQuery: string): Promise<URLSearchParams | null> => {
  const signatureAt = rawQuery.indexOf('&signature=');
  if (signatureAt <= 0) return null;
  const params = new URLSearchParams(rawQuery);
  const signature = params.get('signature');
  const keyId = params.get('key_id');
  if (!signature || !keyId) return null;

  const key = await getKey(keyId);
  if (!key) return null;
  const signed = Buffer.from(rawQuery.slice(0, signatureAt), 'utf8');
  try {
    const ok = crypto.verify('sha256', signed, { key, dsaEncoding: 'der' }, Buffer.from(signature, 'base64url'));
    return ok ? params : null;
  } catch {
    return null;
  }
};

const DEVICE_ID = /^[a-zA-Z0-9-]{12,64}$/;
export const AD_NONCE = /^[a-f0-9]{32}$/;

/**
 * Stores one verified reward. Returns what happened, for the log; Google only needs a 200.
 * Callbacks without our user id / nonce (e.g. AdMob's "Verify URL" test) are accepted and ignored.
 */
export const recordVerifiedReward = async (params: URLSearchParams): Promise<'stored' | 'duplicate' | 'ignored'> => {
  const transactionId = params.get('transaction_id') ?? '';
  const deviceId = params.get('user_id') ?? '';
  const nonce = params.get('custom_data') ?? '';
  const adUnit = params.get('ad_unit') ?? '';
  if (!transactionId || !DEVICE_ID.test(deviceId) || !AD_NONCE.test(nonce) || !isOurAdUnit(adUnit)) return 'ignored';

  try {
    const result = await AdReward.updateOne(
      { transactionId },
      { $setOnInsert: { transactionId, deviceId, nonce, adUnit, claimedAt: null, expiresAt: new Date(Date.now() + REWARD_TTL_MS) } },
      { upsert: true }
    );
    return result.upsertedCount ? 'stored' : 'duplicate';
  } catch (error: any) {
    // Google retried the same callback at the same moment
    if (error?.code === 11000) return 'duplicate';
    throw error;
  }
};
