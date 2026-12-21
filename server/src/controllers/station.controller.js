import { ok, created, pageResult } from '../utils/response.js';
import { writeAuditLog } from '../utils/audit.js';
import * as stationService from '../services/station.service.js';

export async function list(req, res) {
  const result = await stationService.listStations(req.validatedQuery);
  return pageResult(res, result);
}

export async function options(req, res) {
  const { enabledOnly } = req.validatedQuery;
  const items = await stationService.listStationOptions({
    enabledOnly: enabledOnly === 'true' || enabledOnly === '1',
  });
  return ok(res, items, '获取成功');
}

export async function create(req, res) {
  const station = await stationService.createStation(req.body);
  await writeAuditLog({
    req,
    module: 'STATION',
    action: 'CREATE',
    targetType: 'station',
    targetId: station.id,
    detail: `新增站点 ${station.stationCode} ${station.stationName}`,
  });
  return created(res, station, '新增站点成功');
}

export async function update(req, res) {
  const id = Number(req.validatedParams.id);
  const station = await stationService.updateStation(id, req.body);
  await writeAuditLog({
    req,
    module: 'STATION',
    action: 'UPDATE',
    targetType: 'station',
    targetId: id,
    detail: `修改站点 ${station.stationCode} ${station.stationName}`,
  });
  return ok(res, station, '修改站点成功');
}

export async function updateStatus(req, res) {
  const id = Number(req.validatedParams.id);
  const { status } = req.body;
  const station = await stationService.updateStationStatus(id, status);
  await writeAuditLog({
    req,
    module: 'STATION',
    action: 'STATUS',
    targetType: 'station',
    targetId: id,
    detail: `${status === 1 ? '启用' : '停用'}站点 ${station.stationCode} ${station.stationName}`,
  });
  return ok(res, station, status === 1 ? '站点已启用' : '站点已停用');
}

export async function remove(req, res) {
  const id = Number(req.validatedParams.id);
  const station = await stationService.getStationById(id);
  await stationService.deleteStation(id);
  await writeAuditLog({
    req,
    module: 'STATION',
    action: 'DELETE',
    targetType: 'station',
    targetId: id,
    detail: `删除站点 ${station?.stationCode || id} ${station?.stationName || ''}`.trim(),
  });
  return ok(res, null, '删除站点成功');
}

export async function detail(req, res) {
  const station = await stationService.getStationById(Number(req.validatedParams.id));
  return ok(res, station, '获取成功');
}
