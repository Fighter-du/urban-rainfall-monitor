import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// 读取 server/.env（server/src/config -> server/.env）
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function required(name) {
  const value = process.env[name];
  if (value === undefined || String(value).trim() === '') {
    throw new Error(`缺少必需的环境变量: ${name}，请检查 server/.env`);
  }
  return String(value);
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 3000),

  DB_HOST: process.env.DB_HOST || '127.0.0.1',
  DB_PORT: Number(process.env.DB_PORT || 3306),
  DB_NAME: process.env.DB_NAME || 'rainfall_monitor',
  DB_USER: required('DB_USER'),
  DB_PASSWORD: process.env.DB_PASSWORD ?? '',

  DB_ADMIN_USER: process.env.DB_ADMIN_USER || 'root',
  DB_ADMIN_PASSWORD: process.env.DB_ADMIN_PASSWORD ?? '',

  JWT_SECRET: required('JWT_SECRET'),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '8h',
  COOKIE_NAME: process.env.COOKIE_NAME || 'rainfall_token',
  COOKIE_SECURE: String(process.env.COOKIE_SECURE).toLowerCase() === 'true',
};

if (env.JWT_SECRET.length < 32) {
  // 仅提示，不中断开发
  console.warn('[env] 警告：JWT_SECRET 长度不足 32 字符，生产环境请更换为更安全的随机串');
}
