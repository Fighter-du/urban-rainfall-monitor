#!/usr/bin/env bash
# Sealos DevBox 应用发布启动入口。
# 注意：构建必须在开发环境提前完成（npm install && npm run build），这里只负责启动。
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"

export NODE_ENV=production
export PORT="${PORT:-3000}"

if [ ! -f web/dist/index.html ]; then
  echo "[entrypoint] 未找到 web/dist/index.html，请先执行 npm install && npm run build" >&2
  exit 1
fi

exec npm start
