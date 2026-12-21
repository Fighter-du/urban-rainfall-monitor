# Sealos 部署指南

本项目是 Vue 3 + Express 5 + MySQL 的完整前后端应用。生产模式下 Express 在 3000 端口同时提供 `/api` 与 `web/dist` 静态页面，部署时只需要暴露一个端口。

相关文件：`Dockerfile`、`.dockerignore`、`entrypoint.sh`、`scripts/init-db.sh`、`server/.env.production.example`。

## 1. 创建 MySQL（Sealos 数据库）

1. Sealos 控制台 → 数据库 → MySQL → 创建实例（建议 MySQL 8.x）。**实例名**只能用字母、数字和 `-`，例如 `rainfall-monitor`（不能用下划线）。
2. 打开实例详情页 → “连接信息”，点击眼睛图标显示并记录：Username、Password、内网地址 Host、Port。**新版 Sealos MySQL 的连接信息没有单独的“数据库名”字段**，这是正常的（默认只有系统库）。
3. `DB_NAME` 请填写 `rainfall_monitor`，由 `scripts/init-db.sh` 自动创建并导入；若当前账号没有建库权限，请在实例的“数据管理”入口手动创建数据库 `rainfall_monitor`（字符集 utf8mb4）后再运行脚本。不要把系统库 `mysql` 填进去。

> 可用区/工作空间：数据库、DevBox 和之后的应用必须在同一个可用区和同名工作空间，内网地址才能互通；跨区请改用外网地址或重新创建。

## 2. 配置环境变量

```bash
cp server/.env.production.example server/.env
```

重点修改：

- `DB_HOST` / `DB_PORT` / `DB_NAME` / `DB_USER` / `DB_PASSWORD`：`DB_HOST`、`DB_PORT`、`DB_USER`、`DB_PASSWORD` 填连接信息里的 Host、Port、Username、Password；`DB_NAME` 固定填 `rainfall_monitor`。应用和数据库都在 Sealos 时优先使用内网地址。
- `JWT_SECRET`：用 `openssl rand -hex 32` 生成，至少 32 位。
- `COOKIE_SECURE=true`：HTTPS 下必须为 true（本地 HTTP 开发才用 false）。
- `NODE_ENV=production`、`PORT=3000`。

`server/.env` 已被 `.gitignore` 忽略，不要提交真实密码。

## 3. 初始化数据库

项目根目录执行：

```bash
bash scripts/init-db.sh
```

脚本会创建/检查数据库，导入 `server/db/01_schema.sql`、`02_views.sql`、`03_procedures.sql`、`04_triggers.sql`，然后执行 seed 写入演示数据。**注意：它会重建表结构并清空已有业务数据**，确认后输入 `yes`，或追加 `--yes` 跳过确认。

> 不要使用 `npm run db:reset`：它面向本地 MySQL，会 DROP DATABASE 并创建 `'rainfall_app'@'localhost'` 用户，不适用于 Sealos 托管数据库。

如果当前账号权限不足，改用实例管理员账号；或赋予应用账号所需权限（建视图、存储过程、触发器通常只在初始化时需要）：

```sql
GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON `rainfall_monitor`.* TO 'rainfall_app'@'%';
```

## 4. DevBox 部署（推荐）

在 DevBox 项目的 Web 终端中执行：

```bash
git clone https://github.com/Fighter-du/urban-rainfall-monitor.git
cd urban-rainfall-monitor
npm install
cp server/.env.production.example server/.env   # 填写真实环境变量
npm run build
./entrypoint.sh
```

- DevBox 环境选 Node.js 22，资源建议 2C4G，网络至少暴露 3000 端口。
- 预览地址为 HTTPS，所以 `COOKIE_SECURE=true`。
- `entrypoint.sh` 只启动服务，不包含构建步骤；构建需要提前完成。
- 访问 `https://<预览域名>/api/health`，返回 `{"status":"ok","database":"up"}` 表示前后端与数据库都正常。
- 验证通过后，在 DevBox 中“发布/部署”到应用管理，选择端口 3000。
- 发布后在应用管理中确认环境变量已配置（特别是数据库地址、`JWT_SECRET`、`COOKIE_SECURE=true`）。
- 建议发布后暂停 DevBox 节省费用。
- 如果 DevBox 打包镜像时会包含 `server/.env`，发布前先删除该文件，改为在应用管理中配置环境变量。

## 5. Docker 镜像部署

```bash
docker build -t <你的镜像仓库>/rainfall-monitor:1.0.0 .
docker push <你的镜像仓库>/rainfall-monitor:1.0.0
```

然后在 Sealos 应用管理 → 创建应用，填写镜像地址，端口配置 `3000`、协议 `https`，环境变量按第 2 节配置。镜像内不包含 `server/.env`，必须通过应用环境变量提供。

## 6. 常见问题

| 现象 | 排查方向 |
|---|---|
| 页面能打开但接口 404 / 数据为空 | 应用未以 `NODE_ENV=production` 运行（Express 没有托管 `web/dist`），或没有执行 `npm run build` |
| 登录后马上掉登录态 | HTTPS 下 `COOKIE_SECURE` 必须为 `true`；本地 HTTP 开发才用 `false` |
| 启动日志报缺环境变量 | 检查 `DB_USER`、`JWT_SECRET` 等是否已配置 |
| 连不上数据库 | 检查地址、端口、用户名密码；同平台优先使用内网地址 |
| `/api/health` 返回 503 | 数据库未启动/连接配置不对 |
| 数据库初始化失败 | 不能使用 `db:reset`；按第 3 节用 `scripts/init-db.sh` 或 mysql 客户端导入 |

演示账号：`admin / Admin@123`（管理员）、`operator / Operator@123`（操作员）。
