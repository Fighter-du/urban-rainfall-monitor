import { ZodError } from 'zod';
import { ApiError } from '../utils/errors.js';
import { fail } from '../utils/response.js';

/** API 404 处理（仅对 /api 前缀返回 JSON） */
export function notFoundHandler(req, res, next) {
  // 挂载在 /api 下时 req.path 已去掉前缀，使用 originalUrl 判断
  if (req.originalUrl.startsWith('/api')) {
    return fail(res, 404, '接口不存在');
  }
  return next();
}

/** 全局错误处理，统一转换为中文友好提示，不暴露堆栈/SQL */
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  // 业务异常
  if (err instanceof ApiError) {
    return fail(res, err.status, err.message, err.errors);
  }

  // zod 校验异常
  if (err instanceof ZodError) {
    const errors = err.issues.map((issue) => ({
      field: issue.path && issue.path.length ? issue.path.join('.') : 'body',
      message: issue.message,
    }));
    return fail(res, 400, '请求参数校验失败', errors);
  }

  const code = err?.code;

  // MySQL 唯一冲突
  if (code === 'ER_DUP_ENTRY') {
    return fail(res, 409, '数据已存在，请勿重复提交');
  }
  // 外键约束
  if (code === 'ER_NO_REFERENCED_ROW' || code === 'ER_NO_REFERENCED_ROW_2' || code === 'ER_ROW_IS_REFERENCED' || code === 'ER_ROW_IS_REFERENCED_2') {
    return fail(res, 409, '存在关联数据，无法完成该操作');
  }
  // CHECK 约束
  if (code === 'ER_CHECK_CONSTRAINT_VIOLATED' || code === 'ER_CONSTRAINT_FAILED') {
    return fail(res, 400, '数据不满足约束条件');
  }
  // 触发器 SIGNAL
  if (code === 'ER_SIGNAL_EXCEPTION') {
    return fail(res, 400, err.sqlMessage || '操作被数据库规则拒绝');
  }
  // 字段长度/类型
  if (code === 'ER_DATA_TOO_LONG') {
    return fail(res, 400, '输入内容过长，请检查后重试');
  }
  // 上传文件过大
  if (code === 'LIMIT_FILE_SIZE') {
    return fail(res, 413, '上传文件超过大小限制（5MB）');
  }
  if (code === 'LIMIT_UNEXPECTED_FILE') {
    return fail(res, 400, '上传字段不正确，请使用 file 字段');
  }

  // 未知异常：服务端打印堆栈，前端只看到通用文案
  console.error('[error] 未处理异常:', err);
  return fail(res, 500, '服务器内部错误，请稍后重试');
}
