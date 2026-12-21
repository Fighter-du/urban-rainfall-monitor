import { ApiError } from '../utils/errors.js';

function toFieldErrors(issues, fallback) {
  return issues.map((issue) => ({
    field: issue.path && issue.path.length ? issue.path.join('.') : fallback,
    message: issue.message,
  }));
}

/**
 * 校验请求体（body）
 * @param {import('zod').ZodTypeAny} schema
 */
export function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return next(ApiError.badRequest('请求参数校验失败', toFieldErrors(parsed.error.issues, 'body')));
    }
    req.body = parsed.data;
    return next();
  };
}

/**
 * 校验查询参数（query）。Express 5 的 req.query 为只读 getter，
 * 校验结果放入 req.validatedQuery。
 * @param {import('zod').ZodTypeAny} schema
 */
export function validateQuery(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      return next(ApiError.badRequest('查询参数校验失败', toFieldErrors(parsed.error.issues, 'query')));
    }
    req.validatedQuery = parsed.data;
    return next();
  };
}

/**
 * 校验路径参数（params）
 * @param {import('zod').ZodTypeAny} schema
 */
export function validateParams(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) {
      return next(ApiError.badRequest('路径参数校验失败', toFieldErrors(parsed.error.issues, 'params')));
    }
    req.validatedParams = parsed.data;
    return next();
  };
}
