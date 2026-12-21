-- ============================================================
-- 城市降雨监测数据管理系统 - 存储过程定义
-- 说明：DELIMITER 为 mysql 命令行客户端指令，请勿用 mysql2 直接执行本文件
-- ============================================================

USE rainfall_monitor;

-- 存储过程 1：按站点分组统计指定日期区间的雨量（SUM / AVG / MAX）
DROP PROCEDURE IF EXISTS sp_station_rainfall_stats;
DELIMITER $$
CREATE PROCEDURE sp_station_rainfall_stats(IN p_start_date DATE, IN p_end_date DATE)
BEGIN
  SELECT
    s.id AS station_id,
    s.station_code,
    s.station_name,
    s.district,
    COUNT(r.id) AS record_count,
    COALESCE(SUM(r.rain_1h), 0) AS sum_rain_1h,
    COALESCE(AVG(r.rain_1h), 0) AS avg_rain_1h,
    COALESCE(MAX(r.rain_1h), 0) AS max_rain_1h,
    COALESCE(AVG(r.rain_24h), 0) AS avg_rain_24h,
    COALESCE(MAX(r.rain_24h), 0) AS max_rain_24h,
    COALESCE(MAX(r.rain_total), 0) AS max_rain_total,
    MAX(r.monitor_time) AS last_monitor_time
  FROM station s
  LEFT JOIN rainfall_record r
    ON r.station_id = s.id
   AND (p_start_date IS NULL OR r.monitor_time >= p_start_date)
   AND (p_end_date IS NULL OR r.monitor_time < DATE_ADD(p_end_date, INTERVAL 1 DAY))
  GROUP BY s.id, s.station_code, s.station_name, s.district
  ORDER BY sum_rain_1h DESC, s.id ASC;
END$$
DELIMITER ;

-- 存储过程 2：按天 / 按月统计降雨趋势
DROP PROCEDURE IF EXISTS sp_rainfall_trend;
DELIMITER $$
CREATE PROCEDURE sp_rainfall_trend(
  IN p_start_date DATE,
  IN p_end_date DATE,
  IN p_granularity VARCHAR(10)
)
BEGIN
  IF p_granularity = 'month' THEN
    SELECT
      DATE_FORMAT(r.monitor_time, '%Y-%m') AS period,
      COUNT(r.id) AS record_count,
      COALESCE(SUM(r.rain_1h), 0) AS sum_rain_1h,
      COALESCE(AVG(r.rain_1h), 0) AS avg_rain_1h,
      COALESCE(MAX(r.rain_1h), 0) AS max_rain_1h,
      COALESCE(AVG(r.rain_24h), 0) AS avg_rain_24h,
      COALESCE(MAX(r.rain_24h), 0) AS max_rain_24h
    FROM rainfall_record r
    WHERE (p_start_date IS NULL OR r.monitor_time >= p_start_date)
      AND (p_end_date IS NULL OR r.monitor_time < DATE_ADD(p_end_date, INTERVAL 1 DAY))
    GROUP BY DATE_FORMAT(r.monitor_time, '%Y-%m')
    ORDER BY period ASC;
  ELSE
    SELECT
      DATE_FORMAT(r.monitor_time, '%Y-%m-%d') AS period,
      COUNT(r.id) AS record_count,
      COALESCE(SUM(r.rain_1h), 0) AS sum_rain_1h,
      COALESCE(AVG(r.rain_1h), 0) AS avg_rain_1h,
      COALESCE(MAX(r.rain_1h), 0) AS max_rain_1h,
      COALESCE(AVG(r.rain_24h), 0) AS avg_rain_24h,
      COALESCE(MAX(r.rain_24h), 0) AS max_rain_24h
    FROM rainfall_record r
    WHERE (p_start_date IS NULL OR r.monitor_time >= p_start_date)
      AND (p_end_date IS NULL OR r.monitor_time < DATE_ADD(p_end_date, INTERVAL 1 DAY))
    GROUP BY DATE_FORMAT(r.monitor_time, '%Y-%m-%d')
    ORDER BY period ASC;
  END IF;
END$$
DELIMITER ;
