import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { pool } from '../config/db.js';
import { ApiError } from '../utils/errors.js';

/**
 * 认证中间件：从 httpOnly Cookie 读取 JWT，校验签名/过期，
 * 然后每次请求都从数据库加载当前用户，确保停用账号的旧 token 立即失效。
 */
export async function authenticate(req, res, next) {
  try {
    const token = req.cookies?.[env.COOKIE_NAME];
    if (!token) {
      throw ApiError.unauthorized('未登录或登录已失效');
    }

    let payload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET);
    } catch {
      throw ApiError.unauthorized('登录已过期，请重新登录');
    }

    const [rows] = await pool.execute(
      'SELECT id, username, real_name, role, status FROM sys_user WHERE id = ? LIMIT 1',
      [payload.sub],
    );
    const user = rows[0];
    if (!user) {
      throw ApiError.unauthorized('用户不存在，请重新登录');
    }
    if (user.status !== 1) {
      throw ApiError.forbidden('账号已停用，请联系管理员');
    }

    req.user = {
      id: user.id,
      username: user.username,
      realName: user.real_name,
      role: user.role,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * 角色校验中间件
 * @param {...string} roles 允许访问的角色
 */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden('无权限执行该操作'));
    }
    return next();
  };
}

/**
 * 可选认证：有有效 token 则挂载 req.user，否则放行（用于退出登录等需要记录用户的公开接口）
 */
export async function optionalAuthenticate(req, res, next) {
  try {
    const token = req.cookies?.[env.COOKIE_NAME];
    if (!token) return next();
    const payload = jwt.verify(token, env.JWT_SECRET);
    const [rows] = await pool.execute(
      'SELECT id, username, real_name, role, status FROM sys_user WHERE id = ? LIMIT 1',
      [payload.sub],
    );
    const user = rows[0];
    if (user && user.status === 1) {
      req.user = {
        id: user.id,
        username: user.username,
        realName: user.real_name,
        role: user.role,
      };
    }
  } catch {
    // 无效 token 直接忽略
  }
  return next();
}
