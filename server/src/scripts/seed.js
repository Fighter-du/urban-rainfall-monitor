import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '../..');
dotenv.config({ path: path.resolve(serverRoot, '.env') });

// 固定随机种子（线性同余生成器），保证可重复
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const round2 = (n) => Math.round(n * 100) / 100;
const pad = (n) => String(n).padStart(2, '0');

function formatDateTime(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(
    d.getMinutes(),
  )}:${pad(d.getSeconds())}`;
}

function formatDate(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function offsetDate(base, days) {
  return new Date(base.getTime() + days * 86400000);
}

// 12 个郑州市雨量站（ZZ-JS-003 最后停用）
const STATIONS = [
  ['ZZ-JS-001', '金水区花园路雨量站', '金水区', '郑州市金水区花园路农业路交叉口'],
  ['ZZ-JS-002', '金水区农业路雨量站', '金水区', '郑州市金水区农业路32号'],
  ['ZZ-ZY-001', '中原区建设路雨量站', '中原区', '郑州市中原区建设西路100号'],
  ['ZZ-EQ-001', '二七区大学路雨量站', '二七区', '郑州市二七区大学路80号'],
  ['ZZ-GC-001', '管城回族区航海路雨量站', '管城回族区', '郑州市管城回族区航海东路'],
  ['ZZ-HJ-001', '惠济区天河路雨量站', '惠济区', '郑州市惠济区天河路'],
  ['ZZ-ZD-001', '郑东新区龙湖雨量站', '郑东新区', '郑州市郑东新区龙湖内环路'],
  ['ZZ-GX-001', '高新区科学大道雨量站', '高新区', '郑州市高新区科学大道'],
  ['ZZ-JK-001', '经开区经南五路雨量站', '经开区', '郑州市经开区经南五路'],
  ['ZZ-HK-001', '航空港区迎宾大道雨量站', '航空港区', '郑州市航空港区迎宾大道'],
  ['ZZ-SJ-001', '上街区淮阳路雨量站', '上街区', '郑州市上街区淮阳路'],
  ['ZZ-JS-003', '金水区北三环雨量站', '金水区', '郑州市金水区北三环'],
];

async function main() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'rainfall_app',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'rainfall_monitor',
    charset: 'utf8mb4',
    dateStrings: true,
    decimalNumbers: true,
    timezone: '+08:00',
    multipleStatements: false,
    allowPublicKeyRetrieval: true,
  });

  const conn = await pool.getConnection();
  try {
    await conn.query("SET time_zone = '+08:00'");
    await conn.beginTransaction();

    // 按依赖顺序清理
    await conn.query('DELETE FROM operation_log');
    await conn.query('DELETE FROM rainfall_record');
    await conn.query('DELETE FROM weather_forecast');
    await conn.query('DELETE FROM station');
    await conn.query('DELETE FROM sys_user');

    // 用户
    const adminHash = await bcrypt.hash('Admin@123', 10);
    const opHash = await bcrypt.hash('Operator@123', 10);
    await conn.query(
      'INSERT INTO sys_user (username, password_hash, real_name, role, status) VALUES (?, ?, ?, ?, 1)',
      ['admin', adminHash, '系统管理员', 'admin'],
    );
    await conn.query(
      'INSERT INTO sys_user (username, password_hash, real_name, role, status) VALUES (?, ?, ?, ?, 1)',
      ['operator', opHash, '值班员', 'operator'],
    );

    // 站点（先全部启用）
    const stationIds = [];
    for (const [code, name, district, address] of STATIONS) {
      const [r] = await conn.query(
        'INSERT INTO station (station_code, station_name, district, address, status) VALUES (?, ?, ?, ?, 1)',
        [code, name, district, address],
      );
      stationIds.push(r.insertId);
    }

    // 降雨记录：最近 30 天，每小时一条；用前缀和计算 24h 与累计
    const rng = createRng(20241221);
    const now = new Date();
    const start = new Date(now.getTime() - 30 * 86400000);
    start.setMinutes(0, 0, 0);

    const records = [];
    for (const stationId of stationIds) {
      const hours = [];
      for (let t = new Date(start); t <= now; t = new Date(t.getTime() + 3600000)) {
        const rand = rng();
        let v = 0;
        if (rand > 0.85) v = round2(rand * 8);
        else if (rand > 0.7) v = round2(rand * 2);
        hours.push({ time: new Date(t), rain1h: v });
      }
      const prefix = [0];
      for (const h of hours) prefix.push(prefix[prefix.length - 1] + h.rain1h);
      for (let i = 0; i < hours.length; i++) {
        const total = round2(prefix[i + 1]);
        const start24 = Math.max(0, i - 23);
        const sum24 = round2(prefix[i + 1] - prefix[start24]);
        records.push([stationId, formatDateTime(hours[i].time), hours[i].rain1h, sum24, total]);
      }
    }

    for (let i = 0; i < records.length; i += 500) {
      const chunk = records.slice(i, i + 500);
      await conn.query(
        'INSERT INTO rainfall_record (station_id, monitor_time, rain_1h, rain_24h, rain_total) VALUES ?',
        [chunk],
      );
    }

    // 最后停用 ZZ-JS-003
    await conn.query("UPDATE station SET status = 0 WHERE station_code = 'ZZ-JS-003'");

    // 天气预报：最近几天 + 未来 3 天，包含草稿和已发布
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const minutesAgo = (m) => formatDateTime(new Date(now.getTime() - m * 60000));
    const forecasts = [
      [
        formatDate(offsetDate(today, -2)),
        '白天',
        '中雨',
        '郑州市气象局',
        '预计白天有中雨，局部大雨，请注意防范。',
        'published',
        minutesAgo(24 * 60 * 2),
      ],
      [
        formatDate(offsetDate(today, -1)),
        '夜间',
        '小雨',
        '郑州市气象局',
        '夜间有小雨，道路湿滑，注意出行安全。',
        'published',
        minutesAgo(24 * 60),
      ],
      [
        formatDate(today),
        '白天',
        '大雨',
        '郑州市气象局',
        '今天白天有中到大雨，局部暴雨，请做好城市内涝防范。',
        'published',
        minutesAgo(10),
      ],
      [
        formatDate(today),
        '夜间',
        '中雨',
        '郑州市气象局',
        '夜间仍有中雨，请注意防范。',
        'draft',
        null,
      ],
      [
        formatDate(offsetDate(today, 1)),
        '白天',
        '小雨',
        '郑州市气象局',
        '明天白天小雨转多云。',
        'draft',
        null,
      ],
      [
        formatDate(offsetDate(today, 2)),
        '全天',
        '暴雨',
        '郑州市气象局',
        '后天有一次强降雨过程，请注意防范。',
        'published',
        minutesAgo(30),
      ],
    ];
    for (const f of forecasts) {
      await conn.query(
        'INSERT INTO weather_forecast (forecast_date, period, rain_level, issuer, content, status, publish_time) VALUES (?, ?, ?, ?, ?, ?, ?)',
        f,
      );
    }

    await conn.commit();
    console.log(
      `[seed] 完成：用户 2 个，站点 ${stationIds.length} 个，降雨记录 ${records.length} 条`,
    );
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('[seed] 写入种子数据失败:', err);
  process.exit(1);
});
