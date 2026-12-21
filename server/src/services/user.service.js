import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { ApiError } from '../utils/errors.js';
import { ROLES } from '../constants/index.js';

const BCRYPT_ROUNDS = 10;

function mapUser(row) {
  return {
    id: row.id,
    username: row.username,
    realName: row.real_name,
    role: row.role,
    status: row.status,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
  };
}

export async function listUsers({ page, pageSize, keyword, role, status }) {
  const where = [];
  const params = [];
  if (keyword) {
    where.push('(username LIKE ? OR real_name LIKE ?)');
    const kw = `%${keyword}%`;
    params.push(kw, kw);
  }
  if (role) {
    where.push('role = ?');
    params.push(role);
  }
  if (status !== undefined) {
    where.push('status = ?');
    params.push(status);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [countRows] = await pool.query(`SELECT COUNT(*) AS total FROM sys_user ${whereSql}`, params);
  const total = Number(countRows[0].total);

  const offset = (page - 1) * pageSize;
  const [rows] = await pool.query(
    `SELECT id, username, real_name, role, status, last_login_at, created_at
     FROM sys_user ${whereSql}
     ORDER BY id ASC
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );
  return { items: rows.map(mapUser), total, page, pageSize };
}

export async function createUser({ username, password, realName, role }) {
  const [exists] = await pool.query('SELECT id FROM sys_user WHERE username = ? LIMIT 1', [username]);
  if (exists.length) throw ApiError.conflict('用户名已存在');

  const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const [result] = await pool.query(
    'INSERT INTO sys_user (username, password_hash, real_name, role, status) VALUES (?, ?, ?, ?, 1)',
    [username, hash, realName, role],
  );
  return { id: result.insertId, username, realName, role, status: 1 };
}

async function assertNotLastAdmin(excludeId) {
  const [rows] = await pool.query(
    "SELECT COUNT(*) AS total FROM sys_user WHERE role = 'admin' AND status = 1 AND id <> ?",
    [excludeId],
  );
  if (Number(rows[0].total) === 0) {
    throw ApiError.badRequest('系统必须至少保留一个启用状态的管理员');
  }
}

export async function updateUser(targetId, { realName, role, status }, currentUser) {
  const [rows] = await pool.query('SELECT id, role, status FROM sys_user WHERE id = ? LIMIT 1', [targetId]);
  const target = rows[0];
  if (!target) throw ApiError.notFound('用户不存在');

  const nextRole = role ?? target.role;
  const nextStatus = status ?? target.status;
  const isSelf = Number(targetId) === Number(currentUser.id);

  if (isSelf && nextStatus === 0) throw ApiError.badRequest('不能停用当前登录账号');
  if (isSelf && nextRole !== ROLES.ADMIN) throw ApiError.badRequest('不能将当前登录账号改为非管理员');

  // 不能停用/降级最后一个启用管理员
  if (target.role === ROLES.ADMIN && (nextRole !== ROLES.ADMIN || nextStatus === 0)) {
    await assertNotLastAdmin(targetId);
  }

  await pool.query('UPDATE sys_user SET real_name = ?, role = ?, status = ? WHERE id = ?', [
    realName,
    nextRole,
    nextStatus,
    targetId,
  ]);
  return { id: Number(targetId), realName, role: nextRole, status: nextStatus };
}

export async function resetPassword(targetId, newPassword) {
  const [rows] = await pool.query('SELECT id FROM sys_user WHERE id = ? LIMIT 1', [targetId]);
  if (!rows.length) throw ApiError.notFound('用户不存在');
  const hash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await pool.query('UPDATE sys_user SET password_hash = ? WHERE id = ?', [hash, targetId]);
}

export async function getUserById(id) {
  const [rows] = await pool.query(
    'SELECT id, username, real_name, role, status, last_login_at, created_at FROM sys_user WHERE id = ? LIMIT 1',
    [id],
  );
  return rows[0] ? mapUser(rows[0]) : null;
}
