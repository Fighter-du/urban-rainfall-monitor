import { pageResult } from '../utils/response.js';
import * as logService from '../services/log.service.js';

export async function list(req, res) {
  const result = await logService.listLogs(req.validatedQuery);
  return pageResult(res, result);
}
