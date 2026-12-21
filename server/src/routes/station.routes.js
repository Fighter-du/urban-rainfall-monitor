import { Router } from 'express';
import { z } from 'zod';
import * as stationController from '../controllers/station.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateBody, validateQuery, validateParams } from '../middleware/validate.js';
import {
  stationSchema,
  listStationQuerySchema,
  stationOptionsQuerySchema,
  stationStatusSchema,
} from '../validators/station.validator.js';

const idParamSchema = z.object({ id: z.coerce.number().int().positive('ID 不合法') });

const router = Router();

router.use(authenticate);

router.get('/', validateQuery(listStationQuerySchema), stationController.list);
// options 必须在 /:id 之前，避免被参数路由吞掉
router.get('/options', validateQuery(stationOptionsQuerySchema), stationController.options);
router.get('/:id', validateParams(idParamSchema), stationController.detail);
router.post('/', validateBody(stationSchema), stationController.create);
router.put('/:id', validateParams(idParamSchema), validateBody(stationSchema), stationController.update);
router.patch(
  '/:id/status',
  validateParams(idParamSchema),
  validateBody(stationStatusSchema),
  stationController.updateStatus,
);
// 删除站点仅管理员
router.delete('/:id', requireRole('admin'), validateParams(idParamSchema), stationController.remove);

export default router;
