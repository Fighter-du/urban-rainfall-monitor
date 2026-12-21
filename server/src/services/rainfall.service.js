import { pool } from '../config/db.js';
import { ApiError } from '../utils/errors.js';

function mapRecord(row) {
  return {
    id: row.id,
    stationId: row.station_id,
    stationCode: row.station_code,
    stationName: row.station_name,
    district: row.district,
    monitorTime: row.monitor_time,
    rain1h: Number(row.rain_1h),
    rain24h: Number(row.rain_24h),
    rainTotal: Number(row.rain_total),
    rainLevel: row.rain_level,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// 列表：从视图 v_rainfall_record_detail 查询，含计算出的降雨等级
export async function listRainfallRecords({ page, pageSize, stationId, startTime, endTime, rainLevel }) {
  const where = [];
  const params = [];
  if (stationId) {
    where.push('station_id = ?');
    params.push(stationId);
  }
  if (startTime) {
    where.push('monitor_time >= ?');
    params.push(startTime);
  }
  if (endTime) {
    where.push('monitor_time <= ?');
    params.push(endTime);
  }
  if (rainLevel) {
    where.push('rain_level = ?');
    params.push(rainLevel);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM v_rainfall_record_detail ${whereSql}`,
    params,
  );
  const total = Number(countRows[0].total);

  const offset = (page - 1) * pageSize;
  const [rows] = await pool.query(
    `SELECT id, station_id, station_code, station_name, district, monitor_time,
            rain_1h, rain_24h, rain_total, rain_level, created_at, updated_at
     FROM v_rainfall_record_detail
     ${whereSql}
     ORDER BY monitor_time DESC, id DESC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );
  return { items: rows.map(mapRecord), total, page, pageSize };
}

async function assertStationEnabled(stationId) {
  const [rows] = await pool.query('SELECT id, status FROM station WHERE id = ? LIMIT 1', [stationId]);
  const station = rows[0];
  if (!station) throw ApiError.badRequest('站点不存在');
  if (station.status !== 1) throw ApiError.badRequest('站点已停用，不能新增降雨记录');
  return station;
}

function assertTimeNotFuture(monitorTime) {
  // 使用数据库 NOW() 比较，避免 Node 与 DB 时区差异
  // 由触发器兜底，这里做业务层友好提示
}

export async function getRecordById(id) {
  const [rows] = await pool.query(
    `SELECT id, station_id, station_code, station_name, district, monitor_time,
            rain_1h, rain_24h, rain_total, rain_level, created_at, updated_at
     FROM v_rainfall_record_detail WHERE id = ? LIMIT 1`,
    [id],
  );
  return rows[0] ? mapRecord(rows[0]) : null;
}

export async function createRainfallRecord({ stationId, monitorTime, rain1h, rain24h, rainTotal }) {
  await assertStationEnabled(stationId);

  // 同一站点同一监测时间唯一
  const [dup] = await pool.query(
    'SELECT id FROM rainfall_record WHERE station_id = ? AND monitor_time = ? LIMIT 1',
    [stationId, monitorTime],
  );
  if (dup.length) throw ApiError.conflict('该站点在此监测时间已存在记录');

  // 业务层校验时间不晚于当前时间（触发器兜底）
  const [nowRows] = await pool.query('SELECT NOW() AS now_time');
  if (String(monitorTime) > String(nowRows[0].now_time)) {
    throw ApiError.badRequest('监测时间不能晚于当前时间');
  }

  const [result] = await pool.query(
    `INSERT INTO rainfall_record (station_id, monitor_time, rain_1h, rain_24h, rain_total)
     VALUES (?, ?, ?, ?, ?)`,
    [stationId, monitorTime, rain1h, rain24h, rainTotal],
  );
  return getRecordById(result.insertId);
}

export async function updateRainfallRecord(id, { monitorTime, rain1h, rain24h, rainTotal }) {
  const [rows] = await pool.query('SELECT id FROM rainfall_record WHERE id = ? LIMIT 1', [id]);
  if (!rows.length) throw ApiError.notFound('降雨记录不存在');

  const [nowRows] = await pool.query('SELECT NOW() AS now_time');
  if (String(monitorTime) > String(nowRows[0].now_time)) {
    throw ApiError.badRequest('监测时间不能晚于当前时间');
  }

  // 站点不可修改，仅更新时间与雨量
  await pool.query(
    `UPDATE rainfall_record
       SET monitor_time = ?, rain_1h = ?, rain_24h = ?, rain_total = ?
     WHERE id = ?`,
    [monitorTime, rain1h, rain24h, rainTotal, id],
  );
  return getRecordById(id);
}

export async function deleteRainfallRecord(id) {
  const [rows] = await pool.query('SELECT id FROM rainfall_record WHERE id = ? LIMIT 1', [id]);
  if (!rows.length) throw ApiError.notFound('降雨记录不存在');
  await pool.query('DELETE FROM rainfall_record WHERE id = ?', [id]);
}

export { assertStationEnabled, mapRecord };
