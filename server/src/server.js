import { env } from './config/env.js';
import { createApp } from './app.js';
import { closePool } from './config/db.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log('========================================');
  console.log(' 城市降雨监测数据管理系统 - 服务已启动');
  console.log(` 地址: http://localhost:${env.PORT}`);
  console.log(` 环境: ${env.NODE_ENV}`);
  console.log(` 数据库: ${env.DB_USER}@${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME}`);
  console.log('========================================');
});

async function shutdown(signal) {
  console.log(`\n[server] 收到 ${signal}，正在关闭服务...`);
  server.close(async () => {
    await closePool().catch(() => {});
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
