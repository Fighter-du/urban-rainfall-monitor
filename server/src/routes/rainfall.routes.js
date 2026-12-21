import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import * as rainfallController from '../controllers/rainfall.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody, validateQuery, validateParams } from '../middleware/validate.js';
import {
  createRainfallSchema,
  updateRainfallSchema,
  listRainfallQuerySchema,
} from '../validators/rainfall.validator.js';
import { ApiError } from '../utils/errors.js';

const idParamSchema = z.object({ id: z.coerce.number().int().positive('ID 不合法') });

// 内存存储，限制 5MB，仅允许 .csv/.xlsx
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = /\.(csv|xlsx)$/i.test(file.originalname);
    if (!ok) return cb(ApiError.badRequest('仅支持 .csv 或 .xlsx 文件'));
    return cb(null, true);
  },
});

const router = Router();

router.use(authenticate);

router.get('/', validateQuery(listRainfallQuerySchema), rainfallController.list);
router.get('/import/template', rainfallController.downloadTemplate);
router.post('/import', upload.single('file'), rainfallController.importRecords);
router.post('/', validateBody(createRainfallSchema), rainfallController.create);
router.put('/:id', validateParams(idParamSchema), validateBody(updateRainfallSchema), rainfallController.update);
router.delete('/:id', validateParams(idParamSchema), rainfallController.remove);

export default router;
