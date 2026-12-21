# 城市降雨监测数据管理系统

> 数据库原理及应用课程设计 · 题目一「城市降雨监测数据管理系统」
> 前后端分离实现，数据库使用 MySQL 8.4 LTS，后端 Node.js 22 + Express 5，前端 Vue 3 + Element Plus + ECharts。

---

## 1. 项目简介

降雨监测是城市防洪排涝预报预警业务的数据源头。本系统面向「雨量监测数据管理」场景，完成站点档案、降雨监测记录、天气预报信息的日常管理，并提供查询、统计和可视化看板。

主要能力：

- **站点档案**：增删改查、启用/停用、删除保护（存在降雨记录时禁止删除）。
- **降雨记录**：单条录入、批量导入（CSV/XLSX）、按站点/时间区间/降雨等级查询、修改、删除。
- **天气预报**：草稿保存、发布、修改、删除、按日期/时段/等级/单位/状态查询。
- **统计分析**：按站点分组统计（SUM / AVG / MAX），日/月趋势，等级分布。
- **用户与权限**：`admin` / `operator` 两种角色，登录、改密、用户管理、操作日志。
- **首页看板**：统计卡片、最新预报、趋势图、站点排行、等级分布、最近记录。

## 2. 技术栈

| 层 | 技术 |
|---|---|
| 数据库 | MySQL 8.4 LTS（utf8mb4 / InnoDB / CHECK 约束 / 视图 / 存储过程 / 触发器） |
| 后端 | Node.js 22、Express 5、mysql2、bcryptjs、jsonwebtoken、zod、multer、xlsx、helmet |
| 前端 | Vue 3、Vite、Element Plus、ECharts（vue-echarts）、Pinia、Vue Router、Axios、dayjs |
| 语言 | 纯 JavaScript（ESM），不使用 TypeScript / ORM |

## 3. 项目结构

```text
rainfall-monitor/
├── README.md
├── readme.txt
├── .gitignore
├── package.json                 # npm workspaces（server、web）
├── samples/
│   └── rainfall-import-sample.csv
├── server/
│   ├── package.json
│   ├── .env.example
│   ├── .env                     # 本地生成，不提交
│   ├── db/
│   │   ├── init.js              # 建库、建账号、执行 SQL、调用 seed
│   │   ├── 01_schema.sql        # 5 张表
│   │   ├── 02_views.sql         # 3 个视图
│   │   ├── 03_procedures.sql    # 2 个存储过程
│   │   └── 04_triggers.sql      # 2 个触发器
│   └── src/
│       ├── server.js / app.js
│       ├── config/ constants/ middleware/ routes/ controllers/ services/ validators/ utils/
│       └── scripts/seed.js
└── web/
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/
        ├── main.js / App.vue
        ├── router/ stores/ api/ layouts/ views/ components/ styles/
```

## 4. 环境要求

- Node.js >= 20（本项目在 Node 22 上开发验证）
- npm >= 10
- MySQL 8.4 LTS
- macOS / Linux / Windows 均可

### 4.1 安装 MySQL（macOS Homebrew 示例）

```bash
brew install mysql@8.4
brew services start mysql@8.4
```

`mysql@8.4` 是 keg-only，客户端可能需要使用绝对路径：

```bash
/opt/homebrew/opt/mysql@8.4/bin/mysql -u root -e "SELECT VERSION();"
```

如需将客户端加入 PATH，可在 `~/.zshrc` 中添加：

```bash
export PATH="/opt/homebrew/opt/mysql@8.4/bin:$PATH"
```

> 新安装的 MySQL root 默认无密码，因此 `.env` 中 `DB_ADMIN_PASSWORD` 留空即可。
> 若你的 root 设置了密码，请填入 `DB_ADMIN_PASSWORD`。

## 5. 快速开始

```bash
# 1. 安装依赖（根目录，自动安装 server 与 web）
npm install

# 2. 准备环境变量
cp server/.env.example server/.env
# 根据本机 MySQL 情况修改 DB_ADMIN_PASSWORD 等

# 3. 初始化数据库（会清空 rainfall_monitor 数据库！）
npm run db:reset

# 4. 启动开发环境（后端 3000 + 前端 5173）
npm run dev
```

访问：

- 前端开发地址：<http://localhost:5173>
- 后端 API：<http://localhost:3000/api>
- 健康检查：<http://localhost:3000/api/health>

### 5.1 生产模式

```bash
npm run build      # 构建 web/dist
NODE_ENV=production npm start   # Express 在 3000 端口同时提供 API 与静态页面
```

访问：<http://localhost:3000>

> 生产演示使用 HTTP，`COOKIE_SECURE` 必须为 `false`，否则 Cookie 不会发送。

## 6. 演示账号

| 用户名 | 密码 | 角色 | 说明 |
|---|---|---|---|
| `admin` | `Admin@123` | 管理员 | 全部功能，含用户管理与操作日志 |
| `operator` | `Operator@123` | 操作员 | 数据管理功能，不能删除站点、不能访问用户/日志 |

## 7. 数据库对象

### 7.1 表（5 张）

| 表名 | 说明 |
|---|---|
| `sys_user` | 系统用户（bcrypt 密码哈希、角色、状态） |
| `station` | 雨量监测站（编号唯一、同区名称唯一） |
| `rainfall_record` | 降雨监测记录（站点外键、1h/24h/累计雨量、CHECK 约束） |
| `weather_forecast` | 天气预报（日期+时段+单位唯一，草稿/已发布） |
| `operation_log` | 操作日志（用户外键、模块、动作、详情、IP） |

### 7.2 视图（3 个）

| 视图 | 用途 |
|---|---|
| `v_rainfall_record_detail` | 降雨记录明细 + 站点信息 + 按 `rain_24h` 计算的降雨等级 |
| `v_station_rainfall_stats` | 按站点汇总记录数、最近监测时间、SUM/AVG/MAX |
| `v_rainfall_daily` | 按站点、按天聚合，供首页趋势使用 |

### 7.3 存储过程（2 个）

| 存储过程 | 用途 |
|---|---|
| `sp_station_rainfall_stats(start, end)` | 按站点分组统计区间内 SUM/AVG/MAX，无记录站点也返回 |
| `sp_rainfall_trend(start, end, granularity)` | 按日/按月统计降雨趋势 |

### 7.4 触发器（2 个）

| 触发器 | 作用 |
|---|---|
| `trg_rainfall_before_insert` | 校验站点存在、启用、监测时间不晚于当前时间 |
| `trg_rainfall_before_update` | 校验监测时间；仅当站点变更时校验新站点状态 |

### 7.5 索引

| 表 | 索引 | 对应查询场景 |
|---|---|---|
| `sys_user` | `uk_user_username`、`idx_user_role`、`idx_user_status` | 登录按用户名、按角色/状态筛选 |
| `station` | `uk_station_code`、`uk_station_name_district`、`idx_station_district`、`idx_station_status` | 编号唯一、同区重名保护、按区/状态筛选 |
| `rainfall_record` | `uk_rainfall_station_time`、`idx_rainfall_monitor_time` | 站点+时间唯一、按监测时间排序/区间查询 |
| `weather_forecast` | `uk_forecast_date_period_issuer`、`idx_forecast_date`、`idx_forecast_status`、`idx_forecast_level` | 唯一约束、按日期/状态/等级筛选 |
| `operation_log` | `idx_log_time`、`idx_log_user`、`idx_log_module_action` | 按时间、用户、模块+动作查询 |

### 7.6 表关系

- `station` 1 : N `rainfall_record`（外键 `ON DELETE RESTRICT`）
- `sys_user` 1 : N `operation_log`（外键 `ON DELETE SET NULL`）
- `weather_forecast` 不直接关联站点，是面向全市的预报信息

## 8. 批量导入

- 支持 `.csv` 与 `.xlsx`，单文件不超过 5MB，最多 2000 行。
- 列头必须依次为：`站点编号`、`监测时间`、`1小时雨量`、`24小时雨量`、`累计雨量`。
- 导入采用 **全量校验 + 事务**：任一行不合法则整批不写入，并返回行号/字段/原因。
- 示例文件：`samples/rainfall-import-sample.csv`（UTF-8 BOM，可直接导入）。
- 模板下载：页面「批量导入」弹窗内点击「下载 CSV 模板」。

示例：

```csv
站点编号,监测时间,1小时雨量,24小时雨量,累计雨量
ZZ-JS-001,2024-06-01 08:00:00,5.20,18.60,120.40
ZZ-ZY-001,2024-06-01 08:00:00,12.50,30.00,210.00
ZZ-EQ-001,2024-06-01 09:00:00,0.00,8.20,88.20
```

## 9. API 概览

| 模块 | 路径 |
|---|---|
| 认证 | `POST /api/auth/login`、`POST /api/auth/logout`、`GET /api/auth/me`、`PUT /api/auth/password` |
| 用户（admin） | `GET/POST /api/users`、`GET/PUT /api/users/:id`、`PUT /api/users/:id/password` |
| 站点 | `GET /api/stations`、`GET /api/stations/options`、`POST /api/stations`、`PUT /api/stations/:id`、`PATCH /api/stations/:id/status`、`DELETE /api/stations/:id`（admin） |
| 降雨记录 | `GET/POST /api/rainfall-records`、`PUT/DELETE /api/rainfall-records/:id`、`POST /api/rainfall-records/import`、`GET /api/rainfall-records/import/template` |
| 天气预报 | `GET/POST /api/forecasts`、`PUT/DELETE /api/forecasts/:id`、`POST /api/forecasts/:id/publish` |
| 统计 | `GET /api/stats/overview`、`GET /api/stats/station-summary`、`GET /api/stats/trend` |
| 操作日志（admin） | `GET /api/operation-logs` |
| 健康检查 | `GET /api/health` |

## 10. 权限矩阵

| 能力 | admin | operator |
|---|---|---|
| 查看首页/站点/降雨记录/预报/统计 | 是 | 是 |
| 站点新增、修改、启停 | 是 | 是 |
| 站点删除 | 是 | 否 |
| 降雨记录新增、修改、删除、导入 | 是 | 是 |
| 天气预报新增、修改、发布、删除 | 是 | 是 |
| 用户管理 | 是 | 否 |
| 操作日志查看 | 是 | 否 |
| 修改自己的密码 | 是 | 是 |

## 11. 安全与健壮性设计

- 密码使用 `bcryptjs` 哈希（cost 10），数据库不存明文。
- JWT 放在 httpOnly Cookie（`rainfall_token`，`SameSite=Lax`），前端不写入 localStorage。
- 认证中间件每次请求从数据库加载用户，停用账号的旧 Token 立即失效。
- 登录接口按 IP 限流（15 分钟 5 次失败）。
- 所有 SQL 使用 `?` 占位符，排序/筛选字段白名单。
- 批量导入使用事务，任一失败整批回滚。
- 统一错误处理：不向前端暴露 SQL/堆栈，触发器 `SIGNAL` 中文消息透传。
- 操作日志写入失败不影响主业务，且绝不记录密码。
- 应用账号 `rainfall_app` 仅授予 `SELECT/INSERT/UPDATE/DELETE/EXECUTE`，无 DDL 权限。

## 12. 备份与恢复

```bash
# 备份
/opt/homebrew/opt/mysql@8.4/bin/mysqldump -u root --single-transaction --routines --triggers rainfall_monitor > backup.sql

# 恢复（先创建数据库）
/opt/homebrew/opt/mysql@8.4/bin/mysql -u root -e "CREATE DATABASE IF NOT EXISTS rainfall_monitor CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;"
/opt/homebrew/opt/mysql@8.4/bin/mysql -u root rainfall_monitor < backup.sql
```

## 13. 演示流程

1. 使用 `admin` 登录，查看首页看板与图表。
2. 站点管理：搜索、新增站点、启停、尝试删除有记录站点（被保护）。
3. 降雨记录：按站点+时间筛选；新增一条；编辑；删除；再导入示例 CSV。
4. 天气预报：新建草稿 → 发布 → 编辑；首页最新预报变化。
5. 统计分析：切换日期区间、日/月趋势，查看站点 SUM/AVG/MAX。
6. 用户管理：新增操作员；退出后用 `operator` 登录，确认菜单与权限差异。
7. 操作日志：`admin` 查看刚刚的操作记录。
8. 生产模式：`npm run build && NODE_ENV=production npm start`，访问 3000 端口。

## 14. 常见问题

**Q1：MySQL 未启动**
```bash
brew services start mysql@8.4
/opt/homebrew/opt/mysql@8.4/bin/mysqladmin -u root ping
```

**Q2：找不到 mysql 客户端**
`mysql@8.4` 为 keg-only，使用绝对路径，或在 `init.js` 中设置 `MYSQL_CLIENT` 环境变量。

**Q3：root 有密码**
在 `server/.env` 中设置 `DB_ADMIN_PASSWORD=你的root密码`。

**Q4：登录后 Cookie 不发送**
本地 HTTP 演示必须保持 `COOKIE_SECURE=false`；前端通过 Vite 代理同源访问。

**Q5：端口被占用**
后端端口在 `.env` 的 `PORT` 修改；前端端口在 `web/vite.config.js` 的 `server.port` 修改。

**Q6：`db:reset` 报 `caching_sha2_password` 公钥错误**
项目已在 `db.js` 与 `seed.js` 中设置 `allowPublicKeyRetrieval: true`，若自行改造连接配置请保留该选项。

## 15. 提交打包说明

- 目录名按老师要求可改为「班级-题目」。
- **不包含**：`node_modules/`、`server/.env`、`.DS_Store`、运行日志。
- **包含**：源码、`server/db/*.sql`、`package-lock.json`、`README.md`、`readme.txt`、`samples/`、`server/.env.example`。
- 可选包含：`web/dist/`（执行 `npm run build` 后）。

> 课程设计报告由学生本人依据本项目真实代码、SQL 与运行结果撰写，本项目不生成报告正文。

# -
