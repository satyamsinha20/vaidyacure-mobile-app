import { Router } from 'express';
import {
  getRemedies,
  getRemedyById,
  createRemedy,
  updateRemedy,
  deleteRemedy,
} from '../controllers/remedy.controller.js';
import { authenticateAdmin, requireRole } from '../middleware/auth.middleware.js';
import { ADMIN_ROLES } from '../config/constants.js';
import { cdnCache } from '../middleware/cache.middleware.js';
import { announce } from '../services/liveEvents.js';

const router = Router();

// Public read access (mobile app + admin panel). The app gets only approved
// remedies; the admin panel adds ?all=1 to see drafts and pending ones too.
// Public reads are cached at the CDN edge for 60s (admin requests with a token bypass it)
router.get('/', cdnCache(60, 600), getRemedies);
router.get('/:id', cdnCache(60, 600), getRemedyById);

// Writes require an admin session; viewers are read-only. After a change, open apps
// reload their remedies (and their notifications, which may list the remedy) at once.
const { SUPERADMIN, MODERATOR, EDITOR } = ADMIN_ROLES;
const live = announce('remedies', 'home');
router.post('/', authenticateAdmin, requireRole(SUPERADMIN, MODERATOR, EDITOR), live, createRemedy);
router.put('/:id', authenticateAdmin, requireRole(SUPERADMIN, MODERATOR, EDITOR), live, updateRemedy);
router.delete('/:id', authenticateAdmin, requireRole(SUPERADMIN, MODERATOR), live, deleteRemedy);

export default router;
