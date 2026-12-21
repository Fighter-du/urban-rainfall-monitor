import { z } from 'zod';

const roleEnum = z.enum(['admin', 'operator'], { message: '角色不合法' });

// 新增用户
export const createUserSchema = z.object({
  username: z
    .string()
    .min(3, '用户名长度需为 3~30 位')
    .max(30, '用户名长度需为 3~30 位')
    .regex(/^[A-Za-z0-9_]+$/, '用户名只能包含字母、数字、下划线'),
  password: z
    .string()
    .min(8, '密码长度需为 8~32 位')
    .max(32, '密码长度需为 8~32 位')
    .regex(/^(?=.*[A-Za-z])(?=.*\d).+$/, '密码至少包含字母和数字'),
  realName: z.string().min(1, '姓名不能为空').max(50, '姓名过长'),
  role: roleEnum,
});

// 修改用户（姓名、角色、状态）
export const updateUserSchema = z.object({
  realName: z.string().min(1, '姓名不能为空').max(50, '姓名过长'),
  role: roleEnum,
  status: z.union([z.literal(0), z.literal(1)]).optional(),
});

// 管理员重置密码
export const resetPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(8, '密码长度需为 8~32 位')
    .max(32, '密码长度需为 8~32 位')
    .regex(/^(?=.*[A-Za-z])(?=.*\d).+$/, '密码至少包含字母和数字'),
});

// 用户列表查询
export const listUserQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  keyword: z.string().trim().max(50).optional(),
  role: z.enum(['admin', 'operator']).optional(),
  status: z.coerce.number().int().min(0).max(1).optional(),
});
