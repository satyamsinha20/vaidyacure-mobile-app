import { DEFAULT_MARKETPLACE, MarketplaceSettings, type MarketplaceValues } from '../../models/MarketplaceSettings.js';
import { AppError } from '../http.js';

const CACHE_MS = 30_000;
let cache: { value: MarketplaceValues; at: number } | null = null;

export const invalidateMarketplaceSettings = (): void => {
  cache = null;
};

/** Booking, refund and payout rules (cached for 30 seconds per server instance) */
export const getMarketplaceSettings = async (): Promise<MarketplaceValues> => {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  const doc = await MarketplaceSettings.findOne({ key: 'global' }).lean();
  const value = { ...DEFAULT_MARKETPLACE } as MarketplaceValues;
  if (doc) {
    for (const key of Object.keys(DEFAULT_MARKETPLACE) as Array<keyof MarketplaceValues>) {
      if (doc[key] !== undefined && doc[key] !== null) (value as Record<string, unknown>)[key] = doc[key];
    }
  }
  cache = { value, at: Date.now() };
  return value;
};

/** Message and code the app shows for anything that needs money while payments are switched off */
export const PAYMENTS_CLOSED_MESSAGE = 'This service is closed for now.';

/** Stops wallet top-ups, real-doctor bookings and payments while the admin has payments switched off */
export const assertPaymentsOpen = async (): Promise<void> => {
  if (!(await getMarketplaceSettings()).paymentsEnabled) throw new AppError(503, PAYMENTS_CLOSED_MESSAGE, 'payments_closed');
};

/** The UPI id patients pay to, or null while payments are switched off (it is then never shown) */
export const payToOrNull = (s: MarketplaceValues) => (s.paymentsEnabled ? { upiId: s.upiId, upiName: s.upiName } : null);
