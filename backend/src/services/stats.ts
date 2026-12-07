import type { NextFunction, Request, Response } from 'express';
import { DailyStat } from '../models/DailyStat.js';
import { DeviceMonth } from '../models/DeviceMonth.js';
import { getDeviceId, incrementCounter } from './rateLimit.js';

/**
 * Counters behind the admin dashboard. Every function here is fire-and-forget:
 * counting must never slow down or break the request it counts.
 */
const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;

const ist = (date: Date) => new Date(date.getTime() + IST_OFFSET_MS);
/** "YYYY-MM-DD" in India */
export const istDay = (date = new Date()) => ist(date).toISOString().slice(0, 10);
/** "YYYY-MM" in India */
export const istMonth = (date = new Date()) => ist(date).toISOString().slice(0, 7);
/** Hour of the day in India, 0–23 */
export const istHour = (date = new Date()) => ist(date).getUTCHours();
/** The moment a month starts in India, `offset` months from this one */
export const istMonthStart = (offset = 0, from = new Date()) => {
  const now = ist(from);
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1) - IST_OFFSET_MS);
};

type StatAdd = { count?: number; value?: number; tokens?: number };

const incStat = (key: string, day: string, add: StatAdd) =>
  DailyStat.updateOne(
    { key, day },
    { $inc: { count: add.count ?? 1, value: add.value ?? 0, tokens: add.tokens ?? 0 } },
    { upsert: true }
  );

/** Adds to today's total for `key` (see DailyStat for the keys) */
export const addStat = (key: string, add: StatAdd = {}): void => {
  const day = istDay();
  incStat(key, day, add).catch((error: { code?: number }) => {
    // Two first-of-the-day upserts can race on the unique index: the retry updates the winner
    if (error?.code === 11000) incStat(key, day, add).catch(() => {});
  });
};

/* -------------------------------------------------------------------------- */
/* APP USE                                                                    */
/* -------------------------------------------------------------------------- */
// Devices already counted in the current hour by this server process, so each
// device costs at most one database write per hour
let countedHour = '';
const countedDevices = new Set<string>();
const MAX_REMEMBERED_DEVICES = 200_000;

const recordDeviceHour = async (device: string, now: Date) => {
  const day = istDay(now);
  const hour = istHour(now);
  try {
    // Exactly once per device and hour, even after a server restart
    const first = (await incrementCounter(`seen:${device}:${day}:${hour}`, 2 * DAY_MS)) === 1;
    if (first) addStat(`usage:${String(hour).padStart(2, '0')}`);
    await DeviceMonth.updateOne({ month: istMonth(now), device }, { $set: { lastSeenAt: now } }, { upsert: true });
  } catch {
    /* a missed count is fine */
  }
};

/**
 * Counts app use per hour and active installs per month. The mobile app sends its
 * install id (X-Device-Id) with its requests; the admin panel does not.
 */
export const trackAppUse = (req: Request, _res: Response, next: NextFunction): void => {
  next();
  const device = getDeviceId(req);
  if (!device || req.method === 'OPTIONS') return;
  const now = new Date();
  const hourKey = `${istDay(now)}:${istHour(now)}`;
  if (hourKey !== countedHour) {
    countedHour = hourKey;
    countedDevices.clear();
  }
  if (countedDevices.has(device) || countedDevices.size >= MAX_REMEMBERED_DEVICES) return;
  countedDevices.add(device);
  void recordDeviceHour(device, now);
};
