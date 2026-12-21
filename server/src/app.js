import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { env } from './config/env.js';
import { checkDatabase } from './config/db.js';
import apiRoutes from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { fail } from './utils/response.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  // 禁用 ETag：避免 304 Not Modified 导致前端 axios 拿到空响应体（首页看板数据为空）
  app.set('etag', false);

  app.use(
    helmet({
      // 本地演示使用 Element Plus 内联样式，放宽 CSP
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // 健康检查（无需登录）
  app.get('/api/health', async (req, res) => {
    try {
      const up = await checkDatabase();
      if (!up) return res.status(503).json({ status: 'error', database: 'down' });
      return res.json({ status: 'ok', database: 'up' });
    } catch (err) {
      return res.status(503).json({ status: 'error', database: 'down' });
    }
  });

  // 业务 API
  app.use('/api', apiRoutes);

  // API 404（在静态资源之前，避免落入 SPA fallback 返回 HTML）
  app.use('/api', notFoundHandler);

  // 生产模式：由 Express 托管前端 dist
  if (env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, '../../web/dist');
    app.use(express.static(distPath));
    // Express 5 通配路由：使用正则，避免 path-to-regexp v8 语法问题
    app.get(/.*/, (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}

export { fail };
