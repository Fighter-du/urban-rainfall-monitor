import { Router } from 'express';
import { z } from 'zod';
import * as userController from '../controllers/user.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateBody, validateQuery, validateParams } from '../middleware/validate.js';
import {
  createUserSchema,
  updateUserSchema,
  resetPasswordSchema,
  listUserQuerySchema,
} from '../validators/user.validator.js';

const idParamSchema = z.object({ id: z.coerce.number().int().positive('ID 不合法') });

const router = Router();

// 用户管理仅管理员可访问
router.use(authenticate, requireRole('admin'));

router.get('/', validateQuery(listUserQuerySchema), userController.list);
router.post('/', validateBody(createUserSchema), userController.create);
router.get('/:id', validateParams(idParamSchema), userController.detail);
router.put('/:id', validateParams(idParamSchema), validateBody(updateUserSchema), userController.update);
router.put(
  '/:id/password',
  validateParams(idParamSchema),
  validateBody(resetPasswordSchema),
  userController.resetPassword,
);

export default router;
