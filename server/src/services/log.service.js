import { pool } from '../config/db.js';

function mapLog(row) {
  return {
    id: row.id,
    userId: row.user_id,
    username: row.username,
    module: row.module,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    detail: row.detail,
    ip: row.ip,
    createdAt: row.created_at,
  };
}

export async function listLogs({ page, pageSize, startDate, endDate, module, action, keyword }) {
  const where = [];
  const params = [];
  if (startDate) {
    where.push('created_at >= ?');
    params.push(`${startDate} 00:00:00`);
  }
  if (endDate) {
    where.push('created_at <= ?');
    params.push(`${endDate} 23:59:59`);
  }
  if (module) {
    where.push('module = ?');
    params.push(module);
  }
  if (action) {
    where.push('action = ?');
    params.push(action);
  }
  if (keyword) {
    where.push('(username LIKE ? OR detail LIKE ?)');
    const kw = `%${keyword}%`;
    params.push(kw, kw);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [countRows] = await pool.query(`SELECT COUNT(*) AS total FROM operation_log ${whereSql}`, params);
  const total = Number(countRows[0].total);
  const offset = (page - 1) * pageSize;
  const [rows] = await pool.query(
    `SELECT * FROM operation_log ${whereSql} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );
  return { items: rows.map(mapLog), total, page, pageSize };
}
