import { z } from 'zod';
import { RAIN_LEVELS } from '../constants/index.js';
import { intWithDefault, optionalInt, optionalEnum, optionalStr } from './common.js';

const DATE_TIME_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
const monitorTime = z.string().regex(DATE_TIME_RE, '监测时间格式应为 YYYY-MM-DD HH:mm:ss');

const rainAmount = z.coerce.number().min(0, '雨量不能为负数').max(99999999, '雨量数值过大');

function refineOrder(schema) {
  return schema
    .refine((d) => d.rain1h <= d.rain24h, {
      message: '1 小时雨量不能大于 24 小时雨量',
      path: ['rain1h'],
    })
    .refine((d) => d.rain24h <= d.rainTotal, {
      message: '24 小时雨量不能大于累计雨量',
      path: ['rain24h'],
    });
}

// 新增降雨记录
export const createRainfallSchema = refineOrder(
  z.object({
    stationId: z.coerce.number().int().positive('站点不能为空'),
    monitorTime,
    rain1h: rainAmount,
    rain24h: rainAmount,
    rainTotal: rainAmount,
  }),
);

// 修改降雨记录（站点不可改）
export const updateRainfallSchema = refineOrder(
  z.object({
    monitorTime,
    rain1h: rainAmount,
    rain24h: rainAmount,
    rainTotal: rainAmount,
  }),
);

// 列表查询
export const listRainfallQuerySchema = z.object({
  page: intWithDefault(1),
  pageSize: intWithDefault(10, z.number().int().min(1).max(100)),
  stationId: optionalInt(z.number().int().positive()),
  startTime: optionalStr(z.string().regex(DATE_TIME_RE, '开始时间格式应为 YYYY-MM-DD HH:mm:ss')),
  endTime: optionalStr(z.string().regex(DATE_TIME_RE, '结束时间格式应为 YYYY-MM-DD HH:mm:ss')),
  rainLevel: optionalEnum(RAIN_LEVELS),
});
