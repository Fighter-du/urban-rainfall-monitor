/**
 * 统一响应封装
 * 成功: { success: true, data, message }
 * 失败: { success: false, message, errors?: [{ field, message }] }
 */

export function ok(res, data = null, message = '操作成功') {
  return res.json({ success: true, data, message });
}

export function created(res, data = null, message = '创建成功') {
  return res.status(201).json({ success: true, data, message });
}

export function pageResult(res, { items, total, page, pageSize }) {
  return res.json({
    success: true,
    data: { items, total, page, pageSize },
    message: '操作成功',
  });
}

export function fail(res, status, message, errors = undefined) {
  const body = { success: false, message };
  if (errors) body.errors = errors;
  return res.status(status).json(body);
}
