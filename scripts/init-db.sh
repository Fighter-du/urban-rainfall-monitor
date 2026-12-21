#!/usr/bin/env bash
# 在 Sealos 托管 MySQL 上初始化 rainfall_monitor 数据库：
#   1) 创建/检查数据库；2) 导入表、视图、存储过程、触发器；3) 写入种子数据。
#
# 用法：
#   先在 server/.env 中配置 DB_HOST / DB_PORT / DB_NAME / DB_USER / DB_PASSWORD，
#   然后执行：bash scripts/init-db.sh
#   也可以直接通过环境变量传入上述值。
#   追加 --yes 可跳过确认（会重建表结构并清空现有业务数据）。
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

ENV_FILE="$ROOT_DIR/server/.env"

# 将 KEY=VALUE 载入环境；已经存在的环境变量优先，不被 .env 覆盖。
load_env() {
  local file="$1" line key value
  [ -f "$file" ] || return 0
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line%$'\r'}"
    case "$line" in ''|'#'*) continue ;; esac
    case "$line" in *=*) ;; *) continue ;; esac
    key="${line%%=*}"
    value="${line#*=}"
    key="${key//[[:space:]]/}"
    [ -n "$key" ] || continue
    case "$value" in
      \"*\") value="${value#\"}"; value="${value%\"}" ;;
      \'*\') value="${value#\'}"; value="${value%\'}" ;;
    esac
    if ! printenv "$key" >/dev/null 2>&1; then
      export "$key=$value"
    fi
  done < "$file"
}

load_env "$ENV_FILE"

DB_HOST="${DB_HOST:-}"
DB_PORT="${DB_PORT:-3306}"
DB_NAME="${DB_NAME:-rainfall_monitor}"
DB_USER="${DB_USER:-}"
DB_PASSWORD="${DB_PASSWORD:-}"

if [ -z "$DB_HOST" ] || [ -z "$DB_USER" ]; then
  echo "缺少 DB_HOST 或 DB_USER：请先配置 server/.env，或通过环境变量传入。" >&2
  exit 1
fi

if ! [[ "$DB_NAME" =~ ^[A-Za-z0-9][A-Za-z0-9_-]*$ ]]; then
  echo "DB_NAME 需以字母或数字开头，只能包含字母、数字、下划线和连字符：$DB_NAME" >&2
  exit 1
fi

if ! command -v mysql >/dev/null 2>&1; then
  echo "未找到 mysql 命令行客户端。macOS: brew install mysql-client；Debian/Ubuntu: sudo apt-get install -y default-mysql-client" >&2
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "未找到 node，请先安装 Node.js >= 20 并执行 npm install。" >&2
  exit 1
fi

if [ ! -d "$ROOT_DIR/node_modules" ]; then
  echo "未找到 node_modules，请先在项目根目录执行 npm install。" >&2
  exit 1
fi

YES=0
if [ "${1:-}" = "--yes" ] || [ "${1:-}" = "-y" ]; then
  YES=1
fi

if [ "$YES" -ne 1 ]; then
  echo "将重建数据库 ${DB_NAME} 的表结构并重置演示数据（会清空现有业务数据）。"
  printf "确认继续？输入 yes："
  if ! read -r answer; then
    echo
    echo "非交互环境请追加 --yes 跳过确认。" >&2
    exit 1
  fi
  if [ "$answer" != "yes" ]; then
    echo "已取消。"
    exit 1
  fi
fi

mysql_cmd() {
  MYSQL_PWD="$DB_PASSWORD" mysql \
    --host="$DB_HOST" \
    --port="$DB_PORT" \
    --user="$DB_USER" \
    --default-character-set=utf8mb4 \
    "$@"
}

echo "[1/3] 检查数据库 ${DB_NAME} ..."
if ! mysql_cmd --database="$DB_NAME" -e "SELECT 1" >/dev/null 2>&1; then
  echo "数据库不存在或当前账号无权访问，尝试创建 ..."
  if ! mysql_cmd -e "CREATE DATABASE \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;"; then
    echo "创建数据库失败。请确认账号有建库权限，或先在 Sealos 控制台创建数据库后重试。" >&2
    exit 1
  fi
fi

echo "[2/3] 导入表结构、视图、存储过程和触发器 ..."
for file in 01_schema.sql 02_views.sql 03_procedures.sql 04_triggers.sql; do
  echo "  - $file"
  # SQL 文件里写死了 USE rainfall_monitor，这里去掉它，改用 --database 指定的库名
  if ! sed -E '/^[[:space:]]*USE[[:space:]]/d' "$ROOT_DIR/server/db/$file" | mysql_cmd --database="$DB_NAME"; then
    echo "导入 $file 失败。请确认该账号对 ${DB_NAME} 有建表/建视图/建存储过程/建触发器权限；必要时改用实例管理员账号。" >&2
    exit 1
  fi
done

echo "[3/3] 写入种子数据 ..."
(
  cd "$ROOT_DIR/server"
  node src/scripts/seed.js
)

echo "完成。演示账号：admin / Admin@123，operator / Operator@123"
