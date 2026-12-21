import XLSX from 'xlsx';
import { pool } from '../config/db.js';
import { ApiError } from '../utils/errors.js';

// 导入列头（顺序固定）
export const EXPECTED_HEADERS = ['站点编号', '监测时间', '1小时雨量', '24小时雨量', '累计雨量'];
const MAX_ROWS = 2000;
const BATCH_SIZE = 500;

/** 将 Excel 日期序列号 / Date 对象 / 字符串统一为 YYYY-MM-DD HH:mm:ss */
function normalizeTime(value) {
  const pad = (n) => String(n).padStart(2, '0');
  if (value instanceof Date) {
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())} ${pad(
      value.getHours(),
    )}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    // CSV 中的日期会被 xlsx 识别为 Excel 序列号，这里显式转换
    const d = XLSX.SSF.parse_date_code(value);
    if (d) {
      return `${d.y}-${pad(d.m)}-${pad(d.d)} ${pad(d.H)}:${pad(d.M)}:${pad(d.S || 0)}`;
    }
  }
  return String(value ?? '').trim();
}

/** 简单 CSV 解析：处理 BOM、CRLF、引号 */
function parseCsv(text) {
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/);
  const rows = [];
  for (const line of lines) {
    if (line.trim() === '') continue;
    const cells = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cells.push(cur);
        cur = '';
      } else {
        cur += ch;
      }
    }
    cells.push(cur);
    rows.push(cells);
  }
  return rows;
}

/**
 * 解析并全量校验导入文件（不写库）。
 * 任何一行不合法都会抛出 422，携带 { row, field, message } 明细。
 * @param {Buffer} buffer 文件二进制
 * @param {string} fileName 原始文件名（用于区分 CSV/XLSX）
 * @returns {Promise<Array<object>>} 校验通过的行
 */
export async function parseAndValidateImport(buffer, fileName = '') {
  let rows;
  if (/\.csv$/i.test(fileName)) {
    // CSV 直接用文本解析，避免 xlsx 将 "YYYY-MM-DD HH:mm:ss" 识别为序列号造成秒级误差
    rows = parseCsv(buffer.toString('utf8'));
  } else {
    let workbook;
    try {
      workbook = XLSX.read(buffer, { type: 'buffer' });
    } catch {
      throw ApiError.unprocessable('文件解析失败，请确认是有效的 CSV/XLSX 文件');
    }
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) throw ApiError.unprocessable('文件中没有工作表');
    const sheet = workbook.Sheets[sheetName];
    // raw: true 保留原始值（日期会以 Excel 序列号返回），由 normalizeTime 统一转换
    rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: '' });
  }
  if (!rows.length) throw ApiError.unprocessable('文件为空');

  // 校验表头（去除 BOM）
  const header = (rows[0] || []).map((h) => String(h).replace(/^\uFEFF/, '').trim());
  const headerOk = EXPECTED_HEADERS.every((h, i) => header[i] === h);
  if (!headerOk) {
    throw ApiError.unprocessable(`表头必须为：${EXPECTED_HEADERS.join('、')}`);
  }

  // 过滤空行
  const dataRows = rows.slice(1).filter((r) => r.some((c) => String(c).trim() !== ''));
  if (!dataRows.length) throw ApiError.unprocessable('没有有效数据行');
  if (dataRows.length > MAX_ROWS) {
    throw ApiError.unprocessable(`最多允许导入 ${MAX_ROWS} 行，当前 ${dataRows.length} 行`);
  }

  // 预加载站点、当前时间、已存在记录
  const [stationRows] = await pool.query('SELECT id, station_code, status FROM station');
  const stationMap = new Map(stationRows.map((s) => [s.station_code, s]));

  const [nowRows] = await pool.query('SELECT NOW() AS now_time');
  const nowStr = String(nowRows[0].now_time);

  const [existingRows] = await pool.query('SELECT station_id, monitor_time FROM rainfall_record');
  const existingSet = new Set(existingRows.map((r) => `${r.station_id}|${r.monitor_time}`));

  const errors = [];
  const records = [];
  const fileKeys = new Set();

  dataRows.forEach((row, idx) => {
    const rowNumber = idx + 2; // Excel 行号从 2 开始（第 1 行为表头）
    const codeRaw = String(row[0] ?? '').trim();
    const timeRaw = normalizeTime(row[1]);
    const r1Raw = String(row[2] ?? '').trim();
    const r24Raw = String(row[3] ?? '').trim();
    const rTotalRaw = String(row[4] ?? '').trim();

    if (!codeRaw) {
      errors.push({ row: rowNumber, field: '站点编号', message: '站点编号不能为空' });
      return;
    }
    const station = stationMap.get(codeRaw);
    if (!station) {
      errors.push({ row: rowNumber, field: '站点编号', message: `站点 ${codeRaw} 不存在` });
      return;
    }
    if (station.status !== 1) {
      errors.push({ row: rowNumber, field: '站点编号', message: `站点 ${codeRaw} 已停用` });
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(timeRaw)) {
      errors.push({ row: rowNumber, field: '监测时间', message: '格式应为 YYYY-MM-DD HH:mm:ss' });
      return;
    }
    if (timeRaw > nowStr) {
      errors.push({ row: rowNumber, field: '监测时间', message: '监测时间不能晚于当前时间' });
      return;
    }
    const key = `${station.id}|${timeRaw}`;
    if (fileKeys.has(key)) {
      errors.push({ row: rowNumber, field: '监测时间', message: '文件内存在重复的站点+监测时间' });
      return;
    }
    if (existingSet.has(key)) {
      errors.push({ row: rowNumber, field: '监测时间', message: '数据库中已存在该站点该时间的记录' });
      return;
    }
    fileKeys.add(key);

    const r1 = Number(r1Raw);
    const r24 = Number(r24Raw);
    const total = Number(rTotalRaw);
    if (!Number.isFinite(r1) || !Number.isFinite(r24) || !Number.isFinite(total)) {
      errors.push({ row: rowNumber, field: '雨量', message: '雨量必须为数字' });
      return;
    }
    if (r1 < 0 || r24 < 0 || total < 0) {
      errors.push({ row: rowNumber, field: '雨量', message: '雨量不能为负数' });
      return;
    }
    if (r1 > r24) {
      errors.push({ row: rowNumber, field: '1小时雨量', message: '1 小时雨量不能大于 24 小时雨量' });
      return;
    }
    if (r24 > total) {
      errors.push({ row: rowNumber, field: '24小时雨量', message: '24 小时雨量不能大于累计雨量' });
      return;
    }

    records.push({
      row: rowNumber,
      stationId: station.id,
      monitorTime: timeRaw,
      rain1h: r1,
      rain24h: r24,
      rainTotal: total,
    });
  });

  if (errors.length) {
    throw ApiError.unprocessable(`导入文件存在 ${errors.length} 处错误，整批未写入`, errors);
  }
  return records;
}

/**
 * 事务批量写入，任何失败整批回滚
 * @param {Array<object>} records
 * @returns {Promise<number>} 写入行数
 */
export async function importRainfallRecords(records) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const values = records.map((r) => [r.stationId, r.monitorTime, r.rain1h, r.rain24h, r.rainTotal]);
    for (let i = 0; i < values.length; i += BATCH_SIZE) {
      const chunk = values.slice(i, i + BATCH_SIZE);
      await conn.query(
        'INSERT INTO rainfall_record (station_id, monitor_time, rain_1h, rain_24h, rain_total) VALUES ?',
        [chunk],
      );
    }
    await conn.commit();
    return records.length;
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') throw ApiError.conflict('导入数据与已有记录重复，整批未写入');
    if (err.code === 'ER_SIGNAL_EXCEPTION') throw ApiError.badRequest(err.sqlMessage || '导入数据被数据库规则拒绝');
    throw err;
  } finally {
    conn.release();
  }
}
