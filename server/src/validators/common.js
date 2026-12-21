import { z } from 'zod';

/** 空字符串 / undefined / null 统一视为“未提供” */
const isBlank = (v) => v === '' || v === undefined || v === null;

/** 可选整数（查询参数），空值转 undefined */
export function optionalInt(inner = z.number().int()) {
  return z.preprocess((v) => (isBlank(v) ? undefined : Number(v)), inner.optional());
}

/** 带默认值的整数（分页参数），空值使用默认值 */
export function intWithDefault(def, inner = z.number().int().min(1)) {
  return z.preprocess((v) => (isBlank(v) ? def : Number(v)), inner);
}

/** 可选字符串，空值转 undefined */
export function optionalStr(inner = z.string().trim()) {
  return z.preprocess((v) => (isBlank(v) ? undefined : v), inner.optional());
}

/** 可选枚举，空值转 undefined */
export function optionalEnum(values, inner) {
  const enumSchema = inner || z.enum(values);
  return z.preprocess((v) => (isBlank(v) ? undefined : v), enumSchema.optional());
}
