import express from 'express';
import { validateCoupon } from '../controllers/couponController.js';
import { submitLead, getLeads } from '../controllers/leadController.js';
import { apiLimiter, submitLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();
router.use(apiLimiter);

router.post('/validate-coupon', validateCoupon);
router.post('/submit', submitLimiter, submitLead);
router.get('/leads', getLeads);

export default router;