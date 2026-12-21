import { z } from 'zod';

// 站点编号：允许 A-Z、0-9、-，长度 3~20
const stationCode = z
  .string()
  .trim()
  .min(3, '站点编号长度需为 3~20 位')
  .max(20, '站点编号长度需为 3~20 位')
  .regex(/^[A-Za-z0-9-]+$/, '站点编号只能包含字母、数字、短横线');

// 新增/修改站点
export const stationSchema = z.object({
  stationCode,
  stationName: z.string().trim().min(2, '站点名称长度需为 2~100 位').max(100, '站点名称长度需为 2~100 位'),
  district: z.string().trim().min(2, '所在区长度需为 2~50 位').max(50, '所在区长度需为 2~50 位'),
  address: z.string().trim().min(2, '地址长度需为 2~255 位').max(255, '地址长度需为 2~255 位'),
  status: z.union([z.literal(0), z.literal(1)]).default(1),
});

// 站点列表查询
export const listStationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  keyword: z.string().trim().max(100).optional(),
  district: z.string().trim().max(50).optional(),
  status: z.coerce.number().int().min(0).max(1).optional(),
});

// 站点下拉选项
export const stationOptionsQuerySchema = z.object({
  enabledOnly: z
    .union([z.literal('true'), z.literal('false'), z.literal('1'), z.literal('0')])
    .optional(),
});

// 切换状态
export const stationStatusSchema = z.object({
  status: z.union([z.literal(0), z.literal(1)]),
});
