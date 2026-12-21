import { pool } from '../config/db.js';
import { ApiError } from '../utils/errors.js';
import { FORECAST_STATUS } from '../constants/index.js';

function mapForecast(row) {
  return {
    id: row.id,
    forecastDate: row.forecast_date,
    period: row.period,
    rainLevel: row.rain_level,
    issuer: row.issuer,
    content: row.content,
    status: row.status,
    publishTime: row.publish_time,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listForecasts({ page, pageSize, startDate, endDate, period, rainLevel, issuer, status }) {
  const where = [];
  const params = [];
  if (startDate) {
    where.push('forecast_date >= ?');
    params.push(startDate);
  }
  if (endDate) {
    where.push('forecast_date <= ?');
    params.push(endDate);
  }
  if (period) {
    where.push('period = ?');
    params.push(period);
  }
  if (rainLevel) {
    where.push('rain_level = ?');
    params.push(rainLevel);
  }
  if (issuer) {
    where.push('issuer LIKE ?');
    params.push(`%${issuer}%`);
  }
  if (status) {
    where.push('status = ?');
    params.push(status);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [countRows] = await pool.query(`SELECT COUNT(*) AS total FROM weather_forecast ${whereSql}`, params);
  const total = Number(countRows[0].total);
  const offset = (page - 1) * pageSize;
  const [rows] = await pool.query(
    `SELECT * FROM weather_forecast ${whereSql} ORDER BY forecast_date DESC, id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );
  return { items: rows.map(mapForecast), total, page, pageSize };
}

export async function getForecastById(id) {
  const [rows] = await pool.query('SELECT * FROM weather_forecast WHERE id = ? LIMIT 1', [id]);
  return rows[0] ? mapForecast(rows[0]) : null;
}

// 唯一键：forecast_date + period + issuer
async function assertUnique({ forecastDate, period, issuer }, excludeId = null) {
  const params = [forecastDate, period, issuer];
  let sql = 'SELECT id FROM weather_forecast WHERE forecast_date = ? AND period = ? AND issuer = ?';
  if (excludeId) {
    sql += ' AND id <> ?';
    params.push(excludeId);
  }
  const [rows] = await pool.query(`${sql} LIMIT 1`, params);
  if (rows.length) throw ApiError.conflict('该发布单位对同一日期、同一时段的预报已存在');
}

export async function createForecast({ forecastDate, period, rainLevel, issuer, content, publishNow }) {
  await assertUnique({ forecastDate, period, issuer });
  const status = publishNow ? FORECAST_STATUS.PUBLISHED : FORECAST_STATUS.DRAFT;
  const [result] = await pool.query(
    `INSERT INTO weather_forecast (forecast_date, period, rain_level, issuer, content, status, publish_time)
     VALUES (?, ?, ?, ?, ?, ?, ${publishNow ? 'NOW()' : 'NULL'})`,
    [forecastDate, period, rainLevel, issuer, content ?? null, status],
  );
  return getForecastById(result.insertId);
}

export async function updateForecast(id, { forecastDate, period, rainLevel, issuer, content }) {
  const existing = await getForecastById(id);
  if (!existing) throw ApiError.notFound('预报不存在');
  await assertUnique({ forecastDate, period, issuer }, id);

  // 已发布：保存时刷新发布时间；草稿：保持草稿
  if (existing.status === FORECAST_STATUS.PUBLISHED) {
    await pool.query(
      `UPDATE weather_forecast
         SET forecast_date = ?, period = ?, rain_level = ?, issuer = ?, content = ?, publish_time = NOW()
       WHERE id = ?`,
      [forecastDate, period, rainLevel, issuer, content ?? null, id],
    );
  } else {
    await pool.query(
      `UPDATE weather_forecast
         SET forecast_date = ?, period = ?, rain_level = ?, issuer = ?, content = ?
       WHERE id = ?`,
      [forecastDate, period, rainLevel, issuer, content ?? null, id],
    );
  }
  return getForecastById(id);
}

export async function publishForecast(id) {
  const existing = await getForecastById(id);
  if (!existing) throw ApiError.notFound('预报不存在');
  if (existing.status === FORECAST_STATUS.PUBLISHED) {
    throw ApiError.conflict('该预报已发布');
  }
  await pool.query('UPDATE weather_forecast SET status = ?, publish_time = NOW() WHERE id = ?', [
    FORECAST_STATUS.PUBLISHED,
    id,
  ]);
  return getForecastById(id);
}

export async function deleteForecast(id) {
  const [rows] = await pool.query('SELECT id FROM weather_forecast WHERE id = ? LIMIT 1', [id]);
  if (!rows.length) throw ApiError.notFound('预报不存在');
  await pool.query('DELETE FROM weather_forecast WHERE id = ?', [id]);
}

export async function getLatestPublishedForecast() {
  const [rows] = await pool.query(
    "SELECT * FROM weather_forecast WHERE status = 'published' ORDER BY publish_time DESC, id DESC LIMIT 1",
  );
  return rows[0] ? mapForecast(rows[0]) : null;
}
