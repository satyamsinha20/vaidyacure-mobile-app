import { Router, Response } from 'express';
import { authenticateAdmin, requireRole, type AuthenticatedRequest } from '../middleware/auth.middleware.js';
import { ADMIN_ROLES } from '../config/constants.js';
import { route } from '../services/http.js';
import { dashboardData } from '../services/dashboard.js';

const router = Router();

/**
 * @route  GET /api/admin/dashboard?months=12
 * @access Super admin (the panel shows these numbers only to the super admin)
 * The six cards and the three charts (AI credits, app use by hour, monthly earnings).
 */
router.get(
  '/',
  authenticateAdmin,
  requireRole(ADMIN_ROLES.SUPERADMIN),
  route(async (req: AuthenticatedRequest, res: Response) => {
    const months = Math.min(24, Math.max(3, Number(req.query.months) || 12));
    res.set('Cache-Control', 'no-store');
    res.json({ status: 'success', data: await dashboardData(months) });
  }, 'dashboard')
);

export default router;
