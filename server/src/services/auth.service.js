import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { pool } from '../config/db.js';
import { ApiError } from '../utils/errors.js';

// bcrypt 计算成本（10~12 之间）
export const BCRYPT_ROUNDS = 10;

export async function findUserByUsername(username) {
  const [rows] = await pool.query(
    'SELECT id, username, password_hash, real_name, role, status FROM sys_user WHERE username = ? LIMIT 1',
    [username],
  );
  return rows[0] || null;
}

/**
 * 校验登录。返回 { ok:false, reason:'invalid' } 表示账号不存在或密码错误（统一提示）；
 * { ok:false, reason:'disabled', user } 表示账号被停用。
 */
export async function verifyLogin(username, password) {
  const user = await findUserByUsername(username);
  if (!user) {
    // 仍执行一次 bcrypt 比较，降低时序差异
    await bcrypt.compare(password, '$2b$10$CwTycUXWue0Thq9StjUM0uJ8eQm9wWqXbEnRl7S9vQ1wC4p6iR5Le');
    return { ok: false, reason: 'invalid' };
  }
  const matched = await bcrypt.compare(password, user.password_hash);
  if (!matched) {
    return { ok: false, reason: 'invalid' };
  }
  if (user.status !== 1) {
    return { ok: false, reason: 'disabled', user };
  }
  await pool.query('UPDATE sys_user SET last_login_at = NOW() WHERE id = ?', [user.id]);
  return {
    ok: true,
    user: {
      id: user.id,
      username: user.username,
      realName: user.real_name,
      role: user.role,
    },
  };
}

export function signToken(user) {
  return jwt.sign(
    { sub: user.id, username: user.username, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN },
  );
}

export async function changePassword(userId, oldPassword, newPassword) {
  const [rows] = await pool.query('SELECT password_hash FROM sys_user WHERE id = ? LIMIT 1', [userId]);
  const user = rows[0];
  if (!user) throw ApiError.notFound('用户不存在');
  const matched = await bcrypt.compare(oldPassword, user.password_hash);
  if (!matched) throw ApiError.badRequest('旧密码不正确');
  const hash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await pool.query('UPDATE sys_user SET password_hash = ? WHERE id = ?', [hash, userId]);
}

export async function getCurrentUser(userId) {
  const [rows] = await pool.query(
    `SELECT id, username, real_name, role, status, last_login_at, created_at
     FROM sys_user WHERE id = ? LIMIT 1`,
    [userId],
  );
  const row = rows[0];
  if (!row) return null;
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
