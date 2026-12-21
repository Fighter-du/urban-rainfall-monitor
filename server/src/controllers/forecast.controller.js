import { ok, created, pageResult } from '../utils/response.js';
import { writeAuditLog } from '../utils/audit.js';
import * as forecastService from '../services/forecast.service.js';

export async function list(req, res) {
  const result = await forecastService.listForecasts(req.validatedQuery);
  return pageResult(res, result);
}

export async function create(req, res) {
  const forecast = await forecastService.createForecast(req.body);
  await writeAuditLog({
    req,
    module: 'FORECAST',
    action: 'CREATE',
    targetType: 'weather_forecast',
    targetId: forecast.id,
    detail: `新增预报：${forecast.forecastDate} ${forecast.period} ${forecast.rainLevel}`,
  });
  return created(res, forecast, '新增预报成功');
}

export async function update(req, res) {
  const id = Number(req.validatedParams.id);
  const forecast = await forecastService.updateForecast(id, req.body);
  await writeAuditLog({
    req,
    module: 'FORECAST',
    action: 'UPDATE',
    targetType: 'weather_forecast',
    targetId: id,
    detail: `修改预报：${forecast.forecastDate} ${forecast.period} ${forecast.rainLevel}`,
  });
  return ok(res, forecast, '修改预报成功');
}

export async function publish(req, res) {
  const id = Number(req.validatedParams.id);
  const forecast = await forecastService.publishForecast(id);
  await writeAuditLog({
    req,
    module: 'FORECAST',
    action: 'PUBLISH',
    targetType: 'weather_forecast',
    targetId: id,
    detail: `发布预报：${forecast.forecastDate} ${forecast.period} ${forecast.rainLevel}`,
  });
  return ok(res, forecast, '发布成功');
}

export async function remove(req, res) {
  const id = Number(req.validatedParams.id);
  await forecastService.deleteForecast(id);
  await writeAuditLog({
    req,
    module: 'FORECAST',
    action: 'DELETE',
    targetType: 'weather_forecast',
    targetId: id,
    detail: `删除预报 ID=${id}`,
  });
  return ok(res, null, '删除预报成功');
}
