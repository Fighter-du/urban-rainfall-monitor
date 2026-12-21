import { ok } from '../utils/response.js';
import * as statsService from '../services/stats.service.js';

export async function overview(req, res) {
  const data = await statsService.getOverview(req.validatedQuery);
  return ok(res, data, '获取成功');
}

export async function stationSummary(req, res) {
  const data = await statsService.getStationSummary(req.validatedQuery);
  return ok(res, data, '获取成功');
}

export async function trend(req, res) {
  const data = await statsService.getTrend(req.validatedQuery);
  return ok(res, data, '获取成功');
}
