import { Router } from 'express';

import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import stationRoutes from './station.routes.js';
import rainfallRoutes from './rainfall.routes.js';
import forecastRoutes from './forecast.routes.js';
import statsRoutes from './stats.routes.js';
import logRoutes from './log.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/stations', stationRoutes);
router.use('/rainfall-records', rainfallRoutes);
router.use('/forecasts', forecastRoutes);
router.use('/stats', statsRoutes);
router.use('/operation-logs', logRoutes);

export default router;
