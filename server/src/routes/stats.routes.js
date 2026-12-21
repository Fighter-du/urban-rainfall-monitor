import { Router } from 'express';
import * as statsController from '../controllers/stats.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validateQuery } from '../middleware/validate.js';
import { statsRangeQuerySchema, trendQuerySchema } from '../validators/stats.validator.js';

const router = Router();

router.use(authenticate);

router.get('/overview', validateQuery(statsRangeQuerySchema), statsController.overview);
router.get('/station-summary', validateQuery(statsRangeQuerySchema), statsController.stationSummary);
router.get('/trend', validateQuery(trendQuerySchema), statsController.trend);

export default router;
