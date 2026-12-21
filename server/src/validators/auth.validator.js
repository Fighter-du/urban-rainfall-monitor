import { z } from 'zod';

// 登录
export const loginSchema = z.object({
  username: z.string().min(1, '用户名不能为空').max(50, '用户名过长'),
  password: z.string().min(1, '密码不能为空').max(100, '密码过长'),
});

// 修改自己的密码
export const changePasswordSchema = z
  .object({
    oldPassword: z.string().min(1, '旧密码不能为空'),
    newPassword: z
      .string()
      .min(8, '新密码长度需为 8~32 位')
      .max(32, '新密码长度需为 8~32 位')
      .regex(/^(?=.*[A-Za-z])(?=.*\d).+$/, '新密码至少包含字母和数字'),
  })
  .refine((data) => data.oldPassword !== data.newPassword, {
    message: '新密码不能与旧密码相同',
    path: ['newPassword'],
  });
