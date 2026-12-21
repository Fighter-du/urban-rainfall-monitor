import { pool } from '../config/db.js';
import { ApiError } from '../utils/errors.js';

function mapStation(row) {
  return {
    id: row.id,
    stationCode: row.station_code,
    stationName: row.station_name,
    district: row.district,
    address: row.address,
    status: row.status,
    recordCount: Number(row.record_count || 0),
    lastMonitorTime: row.last_monitor_time,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// 站点列表：recordCount / lastMonitorTime 来自视图 v_station_rainfall_stats
export async function listStations({ page, pageSize, keyword, district, status }) {
  const where = [];
  const params = [];
  if (keyword) {
    where.push('(v.station_code LIKE ? OR v.station_name LIKE ? OR v.address LIKE ?)');
    const kw = `%${keyword}%`;
    params.push(kw, kw, kw);
  }
  if (district) {
    where.push('v.district = ?');
    params.push(district);
  }
  if (status !== undefined) {
    where.push('v.status = ?');
    params.push(status);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM v_station_rainfall_stats v ${whereSql}`,
    params,
  );
  const total = Number(countRows[0].total);

  const offset = (page - 1) * pageSize;
  const [rows] = await pool.query(
    `SELECT v.station_id AS id, v.station_code, v.station_name, v.district, v.address,
            v.status, v.record_count, v.last_monitor_time, s.created_at, s.updated_at
     FROM v_station_rainfall_stats v
     JOIN station s ON s.id = v.station_id
     ${whereSql}
     ORDER BY v.station_id ASC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );
  return { items: rows.map(mapStation), total, page, pageSize };
}

export async function getStationById(id) {
  const [rows] = await pool.query(
    `SELECT v.station_id AS id, v.station_code, v.station_name, v.district, v.address,
            v.status, v.record_count, v.last_monitor_time, s.created_at, s.updated_at
     FROM v_station_rainfall_stats v
     JOIN station s ON s.id = v.station_id
     WHERE v.station_id = ? LIMIT 1`,
    [id],
  );
  return rows[0] ? mapStation(rows[0]) : null;
}

export async function createStation({ stationCode, stationName, district, address, status }) {
  const [codeRows] = await pool.query('SELECT id FROM station WHERE station_code = ? LIMIT 1', [stationCode]);
  if (codeRows.length) throw ApiError.conflict('站点编号已存在');

  const [nameRows] = await pool.query(
    'SELECT id FROM station WHERE station_name = ? AND district = ? LIMIT 1',
    [stationName, district],
  );
  if (nameRows.length) throw ApiError.conflict('该区已存在同名站点');

  const [result] = await pool.query(
    'INSERT INTO station (station_code, station_name, district, address, status) VALUES (?, ?, ?, ?, ?)',
    [stationCode, stationName, district, address, status],
  );
  return getStationById(result.insertId);
}

export async function updateStation(id, { stationCode, stationName, district, address, status }) {
  const existing = await getStationById(id);
  if (!existing) throw ApiError.notFound('站点不存在');

  const [codeRows] = await pool.query(
    'SELECT id FROM station WHERE station_code = ? AND id <> ? LIMIT 1',
    [stationCode, id],
  );
  if (codeRows.length) throw ApiError.conflict('站点编号已存在');

  const [nameRows] = await pool.query(
    'SELECT id FROM station WHERE station_name = ? AND district = ? AND id <> ? LIMIT 1',
    [stationName, district, id],
  );
  if (nameRows.length) throw ApiError.conflict('该区已存在同名站点');

  await pool.query(
    'UPDATE station SET station_code = ?, station_name = ?, district = ?, address = ?, status = ? WHERE id = ?',
    [stationCode, stationName, district, address, status, id],
  );
  return getStationById(id);
}

export async function updateStationStatus(id, status) {
  const [rows] = await pool.query('SELECT id FROM station WHERE id = ? LIMIT 1', [id]);
  if (!rows.length) throw ApiError.notFound('站点不存在');
  await pool.query('UPDATE station SET status = ? WHERE id = ?', [status, id]);
  return getStationById(id);
}

// 删除站点：存在降雨记录时禁止删除（外键 ON DELETE RESTRICT 作为兜底）
export async function deleteStation(id) {
  const [rows] = await pool.query('SELECT id FROM station WHERE id = ? LIMIT 1', [id]);
  if (!rows.length) throw ApiError.notFound('站点不存在');

  const [recRows] = await pool.query('SELECT COUNT(*) AS cnt FROM rainfall_record WHERE station_id = ?', [id]);
  if (Number(recRows[0].cnt) > 0) {
    throw ApiError.conflict('该站点存在降雨记录，不能删除，请先删除记录或停用站点');
  }
  await pool.query('DELETE FROM station WHERE id = ?', [id]);
}

export async function listStationOptions({ enabledOnly }) {
  const where = enabledOnly ? 'WHERE status = 1' : '';
  const [rows] = await pool.query(
    `SELECT id, station_code, station_name, district, status FROM station ${where} ORDER BY station_code ASC`,
  );
  return rows.map((r) => ({
    id: r.id,
    stationCode: r.station_code,
    stationName: r.station_name,
    district: r.district,
    status: r.status,
  }));
}
