-- ============================================================
-- 城市降雨监测数据管理系统 - 视图定义
-- ============================================================

USE rainfall_monitor;

-- 视图 1：降雨记录明细 + 站点信息 + 计算出的降雨等级（24 小时口径）
DROP VIEW IF EXISTS v_rainfall_record_detail;
CREATE VIEW v_rainfall_record_detail AS
SELECT
  r.id,
  r.station_id,
  s.station_code,
  s.station_name,
  s.district,
  r.monitor_time,
  r.rain_1h,
  r.rain_24h,
  r.rain_total,
  CASE
    WHEN r.rain_24h < 0.1 THEN '无雨'
    WHEN r.rain_24h < 10  THEN '小雨'
    WHEN r.rain_24h < 25  THEN '中雨'
    WHEN r.rain_24h < 50  THEN '大雨'
    WHEN r.rain_24h < 100 THEN '暴雨'
    WHEN r.rain_24h < 250 THEN '大暴雨'
    ELSE '特大暴雨'
  END AS rain_level,
  r.created_at,
  r.updated_at
FROM rainfall_record r
JOIN station s ON s.id = r.station_id;

-- 视图 2：按站点汇总全部历史降雨记录（无记录站点也返回）
DROP VIEW IF EXISTS v_station_rainfall_stats;
CREATE VIEW v_station_rainfall_stats AS
SELECT
  s.id AS station_id,
  s.station_code,
  s.station_name,
  s.district,
  s.address,
  s.status,
  COUNT(r.id) AS record_count,
  MAX(r.monitor_time) AS last_monitor_time,
  COALESCE(SUM(r.rain_1h), 0) AS sum_rain_1h,
  COALESCE(AVG(r.rain_1h), 0) AS avg_rain_1h,
  COALESCE(MAX(r.rain_1h), 0) AS max_rain_1h,
  COALESCE(AVG(r.rain_24h), 0) AS avg_rain_24h,
  COALESCE(MAX(r.rain_24h), 0) AS max_rain_24h,
  COALESCE(MAX(r.rain_total), 0) AS max_rain_total
FROM station s
LEFT JOIN rainfall_record r ON r.station_id = s.id
GROUP BY s.id, s.station_code, s.station_name, s.district, s.address, s.status;

-- 视图 3：按站点、按天聚合（供趋势统计使用）
DROP VIEW IF EXISTS v_rainfall_daily;
CREATE VIEW v_rainfall_daily AS
SELECT
  r.station_id,
  DATE(r.monitor_time) AS stat_date,
  COUNT(r.id) AS record_count,
  COALESCE(SUM(r.rain_1h), 0) AS sum_rain_1h,
  COALESCE(AVG(r.rain_1h), 0) AS avg_rain_1h,
  COALESCE(MAX(r.rain_1h), 0) AS max_rain_1h,
  COALESCE(AVG(r.rain_24h), 0) AS avg_rain_24h,
  COALESCE(MAX(r.rain_24h), 0) AS max_rain_24h
FROM rainfall_record r
GROUP BY r.station_id, DATE(r.monitor_time);
