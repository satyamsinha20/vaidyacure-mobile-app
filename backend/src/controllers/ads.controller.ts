import { Request, Response } from 'express';
import { recordVerifiedReward, verifyAdMobSignature } from '../services/ads/admobSsv.js';

/**
 * @route   GET /api/ads/admob-ssv  - AdMob server-side verification callback (from Google).
 *          Answers 200 for every correctly signed callback, 403 for anything else.
 */
export const admobSsvCallback = async (req: Request, res: Response): Promise<void> => {
  const queryAt = req.originalUrl.indexOf('?');
  const rawQuery = queryAt >= 0 ? req.originalUrl.slice(queryAt + 1) : '';
  try {
    const params = await verifyAdMobSignature(rawQuery);
    if (!params) {
      res.status(403).json({ status: 'error', message: 'Invalid signature.' });
      return;
    }
    const outcome = await recordVerifiedReward(params);
    res.json({ status: 'success', data: { outcome } });
  } catch (error) {
    // Google retries later when it does not get a 200
    console.error('[ads] AdMob callback failed:', error instanceof Error ? error.message : error);
    res.status(503).json({ status: 'error', message: 'Please retry.' });
  }
};
