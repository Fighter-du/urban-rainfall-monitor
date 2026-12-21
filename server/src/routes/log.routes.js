import { Router } from 'express';
import * as logController from '../controllers/log.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateQuery } from '../middleware/validate.js';
import { listLogQuerySchema } from '../validators/stats.validator.js';

const router = Router();

// 操作日志仅管理员可查看
router.use(authenticate, requireRole('admin'));

router.get('/', validateQuery(listLogQuerySchema), logController.list);

export default router;
