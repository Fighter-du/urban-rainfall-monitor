import mysql from 'mysql2/promise';
import { env } from './env.js';

/**
 * 应用连接池：使用低权限账号 rainfall_app（仅 DML + EXECUTE）
 * - dateStrings: DATETIME/DATE 以字符串返回，避免 UTC 偏移
 * - decimalNumbers: DECIMAL 以 number 返回
 * - timezone: +08:00 统一东八区
 */
export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  dateStrings: true,
  decimalNumbers: true,
  timezone: '+08:00',
  // MySQL 8.4 默认 caching_sha2_password，本地开发允许获取公钥
  allowPublicKeyRetrieval: true,
});

// 每条新连接建立时统一设置时区，保证触发器 NOW() 与业务时间一致
pool.on('connection', (connection) => {
  connection.query("SET time_zone = '+08:00'");
});

export async function checkDatabase() {
  const [rows] = await pool.query('SELECT 1 AS ok');
  return rows[0]?.ok === 1;
}

export async function closePool() {
  await pool.end();
}
