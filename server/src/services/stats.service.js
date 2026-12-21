import { pool } from '../config/db.js';
import { RAIN_LEVELS } from '../constants/index.js';
import { getLatestPublishedForecast } from './forecast.service.js';

function toDateString(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// 默认最近 30 天（含今天）
function defaultRange(startDate, endDate) {
  const end = endDate ? new Date(`${endDate}T00:00:00`) : new Date();
  const start = startDate ? new Date(`${startDate}T00:00:00`) : new Date(end.getTime() - 29 * 86400000);
  return { startDate: toDateString(start), endDate: toDateString(end) };
}

const num = (v) => (v === null || v === undefined ? 0 : Number(v));

// 调用存储过程 sp_station_rainfall_stats
export async function getStationSummary({ startDate, endDate }) {
  const range = defaultRange(startDate, endDate);
  const [resultSets] = await pool.query('CALL sp_station_rainfall_stats(?, ?)', [range.startDate, range.endDate]);
  const items = (resultSets[0] || []).map((r) => ({
    stationId: r.station_id,
    stationCode: r.station_code,
    stationName: r.station_name,
    district: r.district,
    recordCount: num(r.record_count),
    sumRain1h: num(r.sum_rain_1h),
    avgRain1h: num(r.avg_rain_1h),
    maxRain1h: num(r.max_rain_1h),
    avgRain24h: num(r.avg_rain_24h),
    maxRain24h: num(r.max_rain_24h),
    maxRainTotal: num(r.max_rain_total),
    lastMonitorTime: r.last_monitor_time,
  }));
  return { startDate: range.startDate, endDate: range.endDate, items };
}

// 调用存储过程 sp_rainfall_trend
export async function getTrend({ startDate, endDate, granularity = 'day' }) {
  const range = defaultRange(startDate, endDate);
  const g = granularity === 'month' ? 'month' : 'day';
  const [resultSets] = await pool.query('CALL sp_rainfall_trend(?, ?, ?)', [range.startDate, range.endDate, g]);
  const items = (resultSets[0] || []).map((r) => ({
    period: r.period,
    recordCount: num(r.record_count),
    sumRain1h: num(r.sum_rain_1h),
    avgRain1h: num(r.avg_rain_1h),
    maxRain1h: num(r.max_rain_1h),
    avgRain24h: num(r.avg_rain_24h),
    maxRain24h: num(r.max_rain_24h),
  }));
  return { granularity: g, items };
}

export async function getOverview({ startDate, endDate }) {
  const range = defaultRange(startDate, endDate);
  const { startDate: start, endDate: end } = range;

  // 全量站点数
  const [stationRows] = await pool.query('SELECT COUNT(*) AS total, SUM(status = 1) AS enabled FROM station');
  const stationTotal = num(stationRows[0].total);
  const stationEnabled = num(stationRows[0].enabled);

  // 区间汇总
  const [aggRows] = await pool.query(
    `SELECT COUNT(*) AS record_count,
            COALESCE(SUM(rain_1h), 0) AS sum_rain_1h,
            COALESCE(AVG(rain_1h), 0) AS avg_rain_1h,
            COALESCE(MAX(rain_1h), 0) AS max_rain_1h,
            COALESCE(AVG(rain_24h), 0) AS avg_rain_24h,
            COALESCE(MAX(rain_24h), 0) AS max_rain_24h,
            COALESCE(MAX(rain_total), 0) AS max_rain_total
     FROM v_rainfall_record_detail
     WHERE monitor_time >= ? AND monitor_time < DATE_ADD(?, INTERVAL 1 DAY)`,
    [start, end],
  );
  const agg = aggRows[0];

  // 等级分布（必须包含 7 个等级）
  const [levelRows] = await pool.query(
    `SELECT rain_level, COUNT(*) AS cnt
     FROM v_rainfall_record_detail
     WHERE monitor_time >= ? AND monitor_time < DATE_ADD(?, INTERVAL 1 DAY)
     GROUP BY rain_level`,
    [start, end],
  );
  const levelMap = new Map(levelRows.map((r) => [r.rain_level, num(r.cnt)]));
  const levelDistribution = RAIN_LEVELS.map((level) => ({ level, count: levelMap.get(level) || 0 }));

  // 趋势（视图 v_rainfall_daily 按日期再汇总）
  const [trendRows] = await pool.query(
    `SELECT DATE_FORMAT(stat_date, '%Y-%m-%d') AS date,
            SUM(record_count) AS record_count,
            COALESCE(SUM(sum_rain_1h), 0) AS sum_rain_1h,
            COALESCE(MAX(max_rain_24h), 0) AS max_rain_24h
     FROM v_rainfall_daily
     WHERE stat_date >= ? AND stat_date <= ?
     GROUP BY stat_date
     ORDER BY stat_date ASC`,
    [start, end],
  );
  const trend = trendRows.map((r) => ({
    date: r.date,
    recordCount: num(r.record_count),
    sumRain1h: num(r.sum_rain_1h),
    maxRain24h: num(r.max_rain_24h),
  }));

  // 站点排行（存储过程，取前 5）
  const summary = await getStationSummary({ startDate: start, endDate: end });
  const stationRanking = summary.items.slice(0, 5).map((s) => ({
    stationId: s.stationId,
    stationCode: s.stationCode,
    stationName: s.stationName,
    district: s.district,
    sumRain1h: s.sumRain1h,
    maxRain24h: s.maxRain24h,
  }));

  // 最新已发布预报
  const latestForecast = await getLatestPublishedForecast();

  // 最近 5 条记录
  const [recentRows] = await pool.query(
    `SELECT id, station_name, monitor_time, rain_level
     FROM v_rainfall_record_detail
     WHERE monitor_time >= ? AND monitor_time < DATE_ADD(?, INTERVAL 1 DAY)
     ORDER BY monitor_time DESC, id DESC
     LIMIT 5`,
    [start, end],
  );
  const recentRecords = recentRows.map((r) => ({
    id: r.id,
    stationName: r.station_name,
    monitorTime: r.monitor_time,
    rainLevel: r.rain_level,
  }));

  return {
    range,
    stationTotal,
    stationEnabled,
    recordCount: num(agg.record_count),
    sumRain1h: num(agg.sum_rain_1h),
    avgRain1h: num(agg.avg_rain_1h),
    maxRain1h: num(agg.max_rain_1h),
    avgRain24h: num(agg.avg_rain_24h),
    maxRain24h: num(agg.max_rain_24h),
    maxRainTotal: num(agg.max_rain_total),
    levelDistribution,
    trend,
    stationRanking,
    latestForecast,
    recentRecords,
  };
}
