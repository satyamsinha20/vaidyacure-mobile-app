import { Router } from 'express';
import { admobSsvCallback } from '../controllers/ads.controller.js';

const router = Router();

// Called by Google (not the app) when a rewarded ad was watched to the end
router.get('/admob-ssv', admobSsvCallback);

export default router;
