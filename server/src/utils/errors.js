/**
 * 业务异常：携带 HTTP 状态码与可选字段级错误
 */
export class ApiError extends Error {
  constructor(status, message, errors = undefined) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    if (errors) this.errors = errors;
  }

  static badRequest(message = '请求参数错误', errors = undefined) {
    return new ApiError(400, message, errors);
  }

  static unauthorized(message = '未登录或登录已失效') {
    return new ApiError(401, message);
  }

  static forbidden(message = '无权限执行该操作') {
    return new ApiError(403, message);
  }

  static notFound(message = '资源不存在') {
    return new ApiError(404, message);
  }

  static conflict(message = '数据冲突') {
    return new ApiError(409, message);
  }

  static payloadTooLarge(message = '文件过大') {
    return new ApiError(413, message);
  }

  static unprocessable(message = '数据校验未通过', errors = undefined) {
    return new ApiError(422, message, errors);
  }
}
