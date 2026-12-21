import { ok, created, pageResult } from '../utils/response.js';
import { writeAuditLog } from '../utils/audit.js';
import { ApiError } from '../utils/errors.js';
import * as rainfallService from '../services/rainfall.service.js';
import { parseAndValidateImport, importRainfallRecords, EXPECTED_HEADERS } from '../services/import.service.js';

export async function list(req, res) {
  const result = await rainfallService.listRainfallRecords(req.validatedQuery);
  return pageResult(res, result);
}

export async function create(req, res) {
  const record = await rainfallService.createRainfallRecord(req.body);
  await writeAuditLog({
    req,
    module: 'RAINFALL',
    action: 'CREATE',
    targetType: 'rainfall_record',
    targetId: record.id,
    detail: `新增降雨记录 ${record.stationCode} ${record.monitorTime}，1h=${record.rain1h}mm，24h=${record.rain24h}mm`,
  });
  return created(res, record, '新增降雨记录成功');
}

export async function update(req, res) {
  const id = Number(req.validatedParams.id);
  const record = await rainfallService.updateRainfallRecord(id, req.body);
  await writeAuditLog({
    req,
    module: 'RAINFALL',
    action: 'UPDATE',
    targetType: 'rainfall_record',
    targetId: id,
    detail: `修改降雨记录 ${record.stationCode} ${record.monitorTime}`,
  });
  return ok(res, record, '修改降雨记录成功');
}

export async function remove(req, res) {
  const id = Number(req.validatedParams.id);
  await rainfallService.deleteRainfallRecord(id);
  await writeAuditLog({
    req,
    module: 'RAINFALL',
    action: 'DELETE',
    targetType: 'rainfall_record',
    targetId: id,
    detail: `删除降雨记录 ID=${id}`,
  });
  return ok(res, null, '删除降雨记录成功');
}

export async function importRecords(req, res) {
  if (!req.file) throw ApiError.badRequest('请上传文件');

  // 处理中文文件名（multer 默认按 latin1 解码）
  let fileName = req.file.originalname || 'unknown';
  try {
    const decoded = Buffer.from(fileName, 'latin1').toString('utf8');
    if (!decoded.includes('\uFFFD')) fileName = decoded;
  } catch {
    // 忽略解码失败，使用原文件名
  }

  const records = await parseAndValidateImport(req.file.buffer, fileName);
  const importedRows = await importRainfallRecords(records);

  await writeAuditLog({
    req,
    module: 'RAINFALL',
    action: 'IMPORT',
    targetType: 'rainfall_record',
    detail: `导入文件 ${fileName}，共 ${records.length} 行，成功 ${importedRows} 行`,
  });
  return ok(res, { totalRows: records.length, importedRows, fileName }, '导入成功');
}

export function downloadTemplate(req, res) {
  const header = EXPECTED_HEADERS.join(',');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="rainfall-import-template.csv"');
  res.send(`\uFEFF${header}\r\n`);
}
