import { pool } from '../config/db.js';

/**
 * 写操作日志。日志失败绝不影响主业务。
 * @param {object} params
 * @param {import('express').Request} [params.req] Express 请求，用于取 req.user / req.ip
 * @param {string} params.module 模块 AUTH/USER/STATION/RAINFALL/FORECAST/SYSTEM
 * @param {string} params.action 动作 LOGIN/CREATE/UPDATE/DELETE/...
 * @param {string} [params.targetType] 目标类型
 * @param {string|number} [params.targetId] 目标 ID
 * @param {string} [params.detail] 详情（禁止记录密码）
 * @param {string} [params.username] 无登录态时的用户名快照
 */
export async function writeAuditLog({ req, module, action, targetType = null, targetId = null, detail = null, username = null }) {
  const userId = req?.user?.id ?? null;
  const uname = username ?? req?.user?.username ?? null;
  const ip = req?.ip ?? null;
  try {
    await pool.execute(
      `INSERT INTO operation_log
         (user_id, username, module, action, target_type, target_id, detail, ip)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        uname,
        module,
        action,
        targetType,
        targetId === null || targetId === undefined ? null : String(targetId),
        detail,
        ip,
      ],
    );
  } catch (err) {
    // 日志写入失败只打印，不抛出
    console.error('[audit] 写入操作日志失败:', err.message);
  }
}
