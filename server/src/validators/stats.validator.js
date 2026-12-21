import { z } from 'zod';
import { LOG_MODULES, LOG_ACTIONS } from '../constants/index.js';
import { intWithDefault, optionalStr, optionalEnum } from './common.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// 操作日志列表查询
export const listLogQuerySchema = z.object({
  page: intWithDefault(1),
  pageSize: intWithDefault(20, z.number().int().min(1).max(100)),
  startDate: optionalStr(z.string().regex(DATE_RE, '开始日期格式应为 YYYY-MM-DD')),
  endDate: optionalStr(z.string().regex(DATE_RE, '结束日期格式应为 YYYY-MM-DD')),
  module: optionalEnum(LOG_MODULES),
  action: optionalEnum(LOG_ACTIONS),
  keyword: optionalStr(z.string().trim().max(100)),
});

// 统计查询（概览 / 站点汇总）
export const statsRangeQuerySchema = z.object({
  startDate: optionalStr(z.string().regex(DATE_RE, '开始日期格式应为 YYYY-MM-DD')),
  endDate: optionalStr(z.string().regex(DATE_RE, '结束日期格式应为 YYYY-MM-DD')),
});

// 趋势查询
export const trendQuerySchema = z.object({
  startDate: optionalStr(z.string().regex(DATE_RE, '开始日期格式应为 YYYY-MM-DD')),
  endDate: optionalStr(z.string().regex(DATE_RE, '结束日期格式应为 YYYY-MM-DD')),
  granularity: optionalEnum(['day', 'month']),
});
