# 城市降雨监测数据管理系统 —— 生产环境镜像
# 构建：docker build -t <你的镜像仓库>/rainfall-monitor:1.0.0 .
# 运行：docker run --rm -p 3000:3000 --env-file server/.env <你的镜像仓库>/rainfall-monitor:1.0.0
FROM node:22-bookworm-slim

WORKDIR /app

# npm workspaces：先拷贝各 package.json 与锁文件，充分利用构建缓存
COPY package.json package-lock.json ./
COPY server/package.json ./server/
COPY web/package.json ./web/
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production \
    PORT=3000
EXPOSE 3000

USER node
CMD ["npm", "start"]
