import crypto from 'crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { startApp, stopApp } from './helpers.js';

/**
 * Real AdMob rewarded ads (live mode): an ad only counts after Google's signed
 * server-side verification callback. Google's key server is faked with a key
 * pair made here, so nothing leaves this machine.
 */
let app: Express;
const KEY_ID = '1234567890';
const google = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const stranger = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
let keyDownloads = 0;

const nonce = () => crypto.randomBytes(16).toString('hex');

/** A callback URL as AdMob builds it: reward fields, then signature and key_id last */
const callbackUrl = (
  fields: Partial<Record<string, string>>,
  options: { signWith?: crypto.KeyObject; keyId?: string; tamper?: (content: string) => string } = {}
) => {
  const content = new URLSearchParams({
    ad_network: '5450213213286189855',
    ad_unit: '6166687475',
    reward_amount: '1',
    reward_item: 'Reward',
    timestamp: String(Date.now()),
    transaction_id: crypto.randomBytes(16).toString('hex'),
    ...fields,
  } as Record<string, string>).toString();
  const signature = crypto
    .sign('sha256', Buffer.from(content), { key: options.signWith ?? google.privateKey, dsaEncoding: 'der' })
    .toString('base64url');
  const sent = options.tamper ? options.tamper(content) : content;
  return `/api/ads/admob-ssv?${sent}&signature=${signature}&key_id=${options.keyId ?? KEY_ID}`;
};

const claim = (deviceId: string, body: object) => request(app).post('/api/consult/ads/reward').set('X-Device-Id', deviceId).send(body);

const setAdsMode = async (adsMode: 'test' | 'live' | 'disabled') => {
  const { AiSettings } = await import('../src/models/AiSettings.js');
  const { invalidateAiConfigCache } = await import('../src/services/ai/configStore.js');
  await AiSettings.findOneAndUpdate({ key: 'global' }, { $set: { adsMode, adsRequired: 3 } }, { upsert: true });
  invalidateAiConfigCache();
};

beforeAll(async () => {
  app = await startApp();
  const { ADMOB_KEYS_URL } = await import('../src/services/ads/admobSsv.js');
  const blocked = globalThis.fetch;
  globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
    if (String(url) !== ADMOB_KEYS_URL) return blocked(url as string, init);
    keyDownloads++;
    const pem = google.publicKey.export({ type: 'spki', format: 'pem' }).toString();
    return new Response(JSON.stringify({ keys: [{ keyId: Number(KEY_ID), pem, base64: '' }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;
}, 120_000);

afterAll(async () => {
  await stopApp();
});

describe('AdMob server-side verification callback', () => {
  it('accepts only callbacks signed with Google’s key', async () => {
    const { AdReward } = await import('../src/models/AdReward.js');
    const fields = { user_id: 'device-ssv-forged-01', custom_data: nonce() };

    expect((await request(app).get(callbackUrl(fields, { signWith: stranger.privateKey }))).status).toBe(403);
    // Changing any field after Google signed it breaks the signature
    const tampered = callbackUrl(fields, { tamper: (c) => c.replace('device-ssv-forged-01', 'device-ssv-other-01') });
    expect((await request(app).get(tampered)).status).toBe(403);
    expect((await request(app).get(callbackUrl(fields, { keyId: '999' }))).status).toBe(403);
    expect((await request(app).get(`/api/ads/admob-ssv?user_id=x&custom_data=${nonce()}`)).status).toBe(403);
    expect((await request(app).get('/api/ads/admob-ssv')).status).toBe(403);
    expect(await AdReward.countDocuments()).toBe(0);
    // Google's keys were downloaded once and then reused (an unknown key id does not refetch every time)
    expect(keyDownloads).toBe(1);
  });

  it('answers AdMob’s "Verify URL" test call (no user id) with 200 and stores nothing', async () => {
    const { AdReward } = await import('../src/models/AdReward.js');
    const res = await request(app).get(callbackUrl({}));
    expect(res.status).toBe(200);
    expect(res.body.data.outcome).toBe('ignored');
    expect(await AdReward.countDocuments()).toBe(0);
  });

  it('ignores rewards from any other ad unit', async () => {
    await setAdsMode('live');
    const deviceId = 'device-ssv-otherunit';
    const n = nonce();
    const res = await request(app).get(callbackUrl({ ad_unit: '1111111111', user_id: deviceId, custom_data: n }));
    expect(res.body.data.outcome).toBe('ignored');
    expect((await claim(deviceId, { nonce: n })).body.code).toBe('reward_pending');
  });
});

describe('live mode: unlocking a free AI doctor with real ads', () => {
  it('counts an ad only after Google confirms it, once, for that device; 3 ads give a token', async () => {
    await setAdsMode('live');
    const deviceId = 'device-ssv-live-0001';

    // Old app builds send no nonce
    const old = await claim(deviceId, {});
    expect(old.status).toBe(400);
    expect(old.body.code).toBe('update_app');

    // First ad: the app asks before Google's callback has arrived
    const first = nonce();
    const early = await claim(deviceId, { nonce: first });
    expect(early.status).toBe(409);
    expect(early.body.code).toBe('reward_pending');

    const url = callbackUrl({ user_id: deviceId, custom_data: first });
    expect((await request(app).get(url)).body.data.outcome).toBe('stored');
    // Google may send the same callback again: stored once
    expect((await request(app).get(url)).body.data.outcome).toBe('duplicate');

    // Another device cannot use this device's ad
    expect((await claim('device-ssv-thief-001', { nonce: first })).body.code).toBe('reward_pending');

    const counted = await claim(deviceId, { nonce: first });
    expect(counted.status).toBe(200);
    expect(counted.body.data).toMatchObject({ watched: 1, required: 3, unlockToken: null });
    // Asking again for the same ad counts nothing
    expect((await claim(deviceId, { nonce: first })).body.data).toMatchObject({ watched: 1, unlockToken: null });

    let token: string | null = null;
    for (let i = 2; i <= 3; i++) {
      const n = nonce();
      expect((await request(app).get(callbackUrl({ user_id: deviceId, custom_data: n }))).status).toBe(200);
      const res = await claim(deviceId, { nonce: n });
      expect(res.status).toBe(200);
      expect(res.body.data.watched).toBe(i);
      token = res.body.data.unlockToken;
    }
    expect(token).toMatch(/^[a-f0-9]{48}$/);

    const { UnlockToken } = await import('../src/models/UnlockToken.js');
    const saved = await UnlockToken.findOne({ deviceId }).lean();
    expect(saved?.method).toBe('ads');
    // Only the hash is stored
    expect(JSON.stringify(saved)).not.toContain(token!);
  });

  it('disabled mode refuses ads', async () => {
    await setAdsMode('disabled');
    const res = await claim('device-ssv-disabled1', { nonce: nonce() });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('ads_unavailable');
    await setAdsMode('test');
  });
});
