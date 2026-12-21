import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..');
dotenv.config({ path: path.resolve(serverRoot, '.env') });

const DB_NAME = process.env.DB_NAME || 'rainfall_monitor';
const DB_USER = process.env.DB_USER || 'rainfall_app';
const DB_PASSWORD = process.env.DB_PASSWORD || '';
const DB_HOST = process.env.DB_HOST || '127.0.0.1';
const DB_PORT = process.env.DB_PORT || '3306';
const ADMIN_USER = process.env.DB_ADMIN_USER || 'root';
const ADMIN_PASSWORD = process.env.DB_ADMIN_PASSWORD || '';

// 探测 mysql 客户端（mysql@8.4 为 keg-only，可能需要绝对路径）
function findMysqlClient() {
  const candidates = [
    process.env.MYSQL_CLIENT,
    '/opt/homebrew/opt/mysql@8.4/bin/mysql',
    '/opt/homebrew/opt/mysql/bin/mysql',
    '/opt/homebrew/bin/mysql',
    '/usr/local/opt/mysql@8.4/bin/mysql',
    '/usr/local/opt/mysql/bin/mysql',
    '/usr/local/bin/mysql',
    '/usr/bin/mysql',
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  try {
    const out = execFileSync('which', ['mysql'], { encoding: 'utf8' }).trim();
    if (out) return out;
  } catch {
    // ignore
  }
  throw new Error('未找到 mysql 客户端，请安装 MySQL 8.4 或设置 MYSQL_CLIENT 环境变量');
}

const MYSQL = findMysqlClient();

// 通过 stdin 传入 SQL，避免中文路径与 DELIMITER 问题
function runSql(content, database = null) {
  const args = [
    `--host=${DB_HOST}`,
    `--port=${DB_PORT}`,
    `--user=${ADMIN_USER}`,
    '--default-character-set=utf8mb4',
  ];
  if (database) args.push(`--database=${database}`);
  if (ADMIN_PASSWORD) args.push(`--password=${ADMIN_PASSWORD}`);
  execFileSync(MYSQL, args, { input: content, stdio: ['pipe', 'inherit', 'inherit'] });
}

function runSqlFile(file, database = null) {
  const content = fs.readFileSync(file, 'utf8');
  console.log(`[db:reset] 执行 ${path.basename(file)} ...`);
  runSql(content, database);
}

function escapeSqlString(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/'/g, "''");
}

async function main() {
  console.log('========================================');
  console.log(' 城市降雨监测数据管理系统 - 数据库初始化');
  console.log(' 警告：该操作会清空 rainfall_monitor 数据库！');
  console.log('========================================');
  console.log(`[db:reset] mysql 客户端: ${MYSQL}`);
  console.log(`[db:reset] 管理员: ${ADMIN_USER}@${DB_HOST}:${DB_PORT}`);

  const pwd = escapeSqlString(DB_PASSWORD);
  const initSql = `
DROP DATABASE IF EXISTS \`${DB_NAME}\`;
CREATE DATABASE \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${pwd}';
ALTER USER '${DB_USER}'@'localhost' IDENTIFIED BY '${pwd}';
CREATE USER IF NOT EXISTS '${DB_USER}'@'127.0.0.1' IDENTIFIED BY '${pwd}';
ALTER USER '${DB_USER}'@'127.0.0.1' IDENTIFIED BY '${pwd}';
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON \`${DB_NAME}\`.* TO '${DB_USER}'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON \`${DB_NAME}\`.* TO '${DB_USER}'@'127.0.0.1';
FLUSH PRIVILEGES;
`;

  console.log('[db:reset] 创建数据库与应用账号 ...');
  runSql(initSql);

  // 执行数据库对象文件（含 DELIMITER，必须用 mysql 客户端）
  runSqlFile(path.join(__dirname, '01_schema.sql'), DB_NAME);
  runSqlFile(path.join(__dirname, '02_views.sql'), DB_NAME);
  runSqlFile(path.join(__dirname, '03_procedures.sql'), DB_NAME);
  runSqlFile(path.join(__dirname, '04_triggers.sql'), DB_NAME);

  // 写入种子数据（独立进程，使用应用账号）
  console.log('[db:reset] 写入种子数据 ...');
  const seedPath = path.resolve(serverRoot, 'src/scripts/seed.js');
  execFileSync(process.execPath, [seedPath], { stdio: 'inherit', cwd: serverRoot });

  console.log('========================================');
  console.log(' 数据库初始化完成！');
  console.log(' 演示账号：admin / Admin@123，operator / Operator@123');
  console.log('========================================');
}

main().catch((err) => {
  console.error('[db:reset] 初始化失败:', err.message);
  process.exit(1);
});
