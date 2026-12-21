城市降雨监测数据管理系统
========================================

项目名称：城市降雨监测数据管理系统（数据库课程设计 · 题目一）
技术栈：MySQL 8.4 + Node.js 22 + Express 5 + Vue 3 + Element Plus + ECharts

环境要求
----------------------------------------
1. Node.js >= 20（本项目在 Node 22 上验证）
2. npm >= 10
3. MySQL 8.4 LTS（macOS 可用 brew install mysql@8.4）

启动命令（在项目根目录执行）
----------------------------------------
1. npm install
2. cp server/.env.example server/.env
3. npm run db:reset      # 会清空 rainfall_monitor 数据库，请谨慎
4. npm run dev           # 后端 3000 + 前端 5173
5. 生产：npm run build && NODE_ENV=production npm start

访问地址
----------------------------------------
开发：http://localhost:5173
生产：http://localhost:3000

演示账号
----------------------------------------
管理员：admin / Admin@123
操作员：operator / Operator@123

详细说明见 README.md
