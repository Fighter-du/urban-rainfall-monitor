import { env } from '../config/env.js';
import { ok } from '../utils/response.js';
import { ApiError } from '../utils/errors.js';
import { writeAuditLog } from '../utils/audit.js';
import * as authService from '../services/auth.service.js';

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.COOKIE_SECURE,
  path: '/',
  maxAge: 8 * 60 * 60 * 1000,
};

export async function login(req, res) {
  const { username, password } = req.body;
  const result = await authService.verifyLogin(username, password);

  if (!result.ok) {
    await writeAuditLog({
      req,
      module: 'AUTH',
      action: 'LOGIN_FAILED',
      detail: `登录失败：${username}`,
      username,
    });
    if (result.reason === 'disabled') {
      throw ApiError.forbidden('账号已停用，请联系管理员');
    }
    throw ApiError.unauthorized('用户名或密码错误');
  }

  const token = authService.signToken(result.user);
  res.cookie(env.COOKIE_NAME, token, COOKIE_OPTIONS);

  req.user = result.user;
  await writeAuditLog({ req, module: 'AUTH', action: 'LOGIN', detail: `登录成功：${username}` });

  return ok(res, result.user, '登录成功');
}

export async function logout(req, res) {
  res.clearCookie(env.COOKIE_NAME, { path: '/' });
  if (req.user) {
    await writeAuditLog({ req, module: 'AUTH', action: 'LOGOUT', detail: '退出登录' });
  }
  return ok(res, null, '已退出登录');
}

export async function me(req, res) {
  const user = await authService.getCurrentUser(req.user.id);
  if (!user) throw ApiError.unauthorized('用户不存在，请重新登录');
  return ok(res, user, '获取成功');
}

export async function changePassword(req, res) {
  const { oldPassword, newPassword } = req.body;
  await authService.changePassword(req.user.id, oldPassword, newPassword);
  await writeAuditLog({ req, module: 'AUTH', action: 'PASSWORD', detail: '修改登录密码' });
  return ok(res, null, '密码修改成功');
}
