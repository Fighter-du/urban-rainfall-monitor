import { z } from 'zod';
import { RAIN_LEVELS, FORECAST_PERIODS, FORECAST_STATUS } from '../constants/index.js';
import { intWithDefault, optionalStr, optionalEnum } from './common.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const forecastDate = z.string().regex(DATE_RE, '预报日期格式应为 YYYY-MM-DD');
const period = z.enum(FORECAST_PERIODS);
const rainLevel = z.enum(RAIN_LEVELS);
const issuer = z.string().trim().min(2, '发布单位长度需为 2~100 位').max(100, '发布单位长度需为 2~100 位');
const content = z.string().trim().max(500, '预报内容不能超过 500 字').optional();

// 新增预报
export const createForecastSchema = z.object({
  forecastDate,
  period,
  rainLevel,
  issuer,
  content,
  publishNow: z.boolean().optional().default(false),
});

// 修改预报
export const updateForecastSchema = z.object({
  forecastDate,
  period,
  rainLevel,
  issuer,
  content,
});

// 列表查询
export const listForecastQuerySchema = z.object({
  page: intWithDefault(1),
  pageSize: intWithDefault(10, z.number().int().min(1).max(100)),
  startDate: optionalStr(z.string().regex(DATE_RE, '开始日期格式应为 YYYY-MM-DD')),
  endDate: optionalStr(z.string().regex(DATE_RE, '结束日期格式应为 YYYY-MM-DD')),
  period: optionalEnum(FORECAST_PERIODS),
  rainLevel: optionalEnum(RAIN_LEVELS),
  issuer: optionalStr(z.string().trim().max(100)),
  status: optionalEnum([FORECAST_STATUS.DRAFT, FORECAST_STATUS.PUBLISHED]),
});
