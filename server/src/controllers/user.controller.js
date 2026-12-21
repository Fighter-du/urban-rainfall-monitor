import { ok, created, pageResult } from '../utils/response.js';
import { writeAuditLog } from '../utils/audit.js';
import * as userService from '../services/user.service.js';

export async function list(req, res) {
  const query = req.validatedQuery;
  const result = await userService.listUsers(query);
  return pageResult(res, result);
}

export async function create(req, res) {
  const user = await userService.createUser(req.body);
  await writeAuditLog({
    req,
    module: 'USER',
    action: 'CREATE',
    targetType: 'sys_user',
    targetId: user.id,
    detail: `新增用户 ${user.username}（${user.realName}，${user.role}）`,
  });
  return created(res, user, '新增用户成功');
}

export async function update(req, res) {
  const id = Number(req.validatedParams.id);
  const user = await userService.updateUser(id, req.body, req.user);
  await writeAuditLog({
    req,
    module: 'USER',
    action: 'UPDATE',
    targetType: 'sys_user',
    targetId: id,
    detail: `修改用户 ID=${id}（${user.realName}，${user.role}，状态${user.status}）`,
  });
  return ok(res, user, '修改用户成功');
}

export async function resetPassword(req, res) {
  const id = Number(req.validatedParams.id);
  await userService.resetPassword(id, req.body.newPassword);
  await writeAuditLog({
    req,
    module: 'USER',
    action: 'PASSWORD',
    targetType: 'sys_user',
    targetId: id,
    detail: `重置用户 ID=${id} 的密码`,
  });
  return ok(res, null, '密码重置成功');
}

export async function detail(req, res) {
  const user = await userService.getUserById(Number(req.validatedParams.id));
  return ok(res, user, '获取成功');
}
