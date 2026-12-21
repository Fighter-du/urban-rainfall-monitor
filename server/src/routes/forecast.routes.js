import { Router } from 'express';
import { z } from 'zod';
import * as forecastController from '../controllers/forecast.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody, validateQuery, validateParams } from '../middleware/validate.js';
import {
  createForecastSchema,
  updateForecastSchema,
  listForecastQuerySchema,
} from '../validators/forecast.validator.js';

const idParamSchema = z.object({ id: z.coerce.number().int().positive('ID 不合法') });

const router = Router();

router.use(authenticate);

router.get('/', validateQuery(listForecastQuerySchema), forecastController.list);
router.post('/', validateBody(createForecastSchema), forecastController.create);
router.put('/:id', validateParams(idParamSchema), validateBody(updateForecastSchema), forecastController.update);
router.post('/:id/publish', validateParams(idParamSchema), forecastController.publish);
router.delete('/:id', validateParams(idParamSchema), forecastController.remove);

export default router;
