import { Router } from 'express';
import { authenticateAdmin, requireRole } from '../middleware/auth.middleware.js';
import { cdnCache } from '../middleware/cache.middleware.js';
import { ADMIN_ROLES } from '../config/constants.js';
import { announce, liveEvents } from '../services/liveEvents.js';
import {
  activeAds,
  carousel,
  createAd,
  createTip,
  deleteAd,
  deleteFeedback,
  deleteNotification,
  deleteTip,
  feedbackStatus,
  feedbackSummary,
  homeContent,
  latestNotifications,
  listAds,
  listFeedback,
  listTips,
  recordAdEvent,
  submitFeedback,
  todaysTip,
  updateAd,
  updateAdSettings,
  updateFeedbackStatus,
  updateTip,
} from '../controllers/content.controller.js';

/* Public endpoints used by the mobile app (/api/app) */
export const appContentRouter = Router();
appContentRouter.get('/feedback/status', feedbackStatus);
appContentRouter.post('/feedback', submitFeedback);
// Cached for only 3 seconds at the CDN: changes made in the admin panel show up in the app
// almost at once, while many phones refreshing together still cost one server call per few seconds
const LIVE = cdnCache(3, 0);
appContentRouter.get('/home', LIVE, homeContent);
appContentRouter.get('/carousel', LIVE, carousel);
appContentRouter.get('/ads', LIVE, activeAds);
appContentRouter.post('/ads/:id/event', recordAdEvent);
appContentRouter.get('/wellness-tip', LIVE, todaysTip);
appContentRouter.get('/notifications', LIVE, latestNotifications);
// Live updates: tells open apps right away when the admin changes something
appContentRouter.get('/events', liveEvents);

/* Admin endpoints (/api/admin/content): every admin can read, editors manage content */
export const adminContentRouter = Router();
const { SUPERADMIN, MODERATOR } = ADMIN_ROLES;
const managers = requireRole(SUPERADMIN, MODERATOR);

adminContentRouter.use(authenticateAdmin);

adminContentRouter.get('/feedback', listFeedback);
adminContentRouter.get('/feedback/summary', feedbackSummary);
adminContentRouter.patch('/feedback/:id', managers, updateFeedbackStatus);
adminContentRouter.delete('/feedback/:id', requireRole(SUPERADMIN), deleteFeedback);

// Changes to ads, tips and notifications reach open apps at once
const home = announce('home');

adminContentRouter.get('/ads', listAds);
adminContentRouter.post('/ads', managers, home, createAd);
adminContentRouter.put('/ads/:id', managers, home, updateAd);
adminContentRouter.delete('/ads/:id', managers, home, deleteAd);
adminContentRouter.put('/ads-settings', managers, home, updateAdSettings);

adminContentRouter.get('/tips', listTips);
adminContentRouter.post('/tips', managers, home, createTip);
adminContentRouter.put('/tips/:id', managers, home, updateTip);
adminContentRouter.delete('/tips/:id', managers, home, deleteTip);

adminContentRouter.delete('/notifications/:id', managers, home, deleteNotification);
