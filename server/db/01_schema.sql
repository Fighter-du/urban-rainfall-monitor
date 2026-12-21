-- ============================================================
-- 城市降雨监测数据管理系统 - 表结构定义
-- 字符集 utf8mb4 / 排序规则 utf8mb4_0900_ai_ci / 存储引擎 InnoDB
-- ============================================================

USE rainfall_monitor;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS operation_log;
DROP TABLE IF EXISTS weather_forecast;
DROP TABLE IF EXISTS rainfall_record;
DROP TABLE IF EXISTS station;
DROP TABLE IF EXISTS sys_user;

SET FOREIGN_KEY_CHECKS = 1;

-- 1. 系统用户表
CREATE TABLE sys_user (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '用户主键',
  username VARCHAR(50) NOT NULL COMMENT '登录名',
  password_hash VARCHAR(255) NOT NULL COMMENT 'bcrypt 哈希',
  real_name VARCHAR(50) NOT NULL COMMENT '姓名',
  role VARCHAR(20) NOT NULL DEFAULT 'operator' COMMENT 'admin 或 operator',
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1 启用 0 停用',
  last_login_at DATETIME NULL COMMENT '最近登录时间',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_user_username (username),
  KEY idx_user_role (role),
  KEY idx_user_status (status),
  CONSTRAINT chk_user_role CHECK (role IN ('admin', 'operator')),
  CONSTRAINT chk_user_status CHECK (status IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='系统用户表';

-- 2. 雨量监测站
CREATE TABLE station (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '站点主键',
  station_code VARCHAR(20) NOT NULL COMMENT '站点编号',
  station_name VARCHAR(100) NOT NULL COMMENT '站点名称',
  district VARCHAR(50) NOT NULL COMMENT '所在区',
  address VARCHAR(255) NOT NULL COMMENT '地址',
  status TINYINT NOT NULL DEFAULT 1 COMMENT '1 启用 0 停用',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_station_code (station_code),
  UNIQUE KEY uk_station_name_district (station_name, district),
  KEY idx_station_district (district),
  KEY idx_station_status (status),
  CONSTRAINT chk_station_status CHECK (status IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='雨量监测站';

-- 3. 降雨监测记录
CREATE TABLE rainfall_record (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '记录主键',
  station_id BIGINT UNSIGNED NOT NULL COMMENT '站点编号',
  monitor_time DATETIME NOT NULL COMMENT '监测时间',
  rain_1h DECIMAL(6,2) NOT NULL DEFAULT 0 COMMENT '1 小时雨量(mm)',
  rain_24h DECIMAL(6,2) NOT NULL DEFAULT 0 COMMENT '24 小时雨量(mm)',
  rain_total DECIMAL(8,2) NOT NULL DEFAULT 0 COMMENT '累计雨量(mm)',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_rainfall_station_time (station_id, monitor_time),
  KEY idx_rainfall_monitor_time (monitor_time),
  CONSTRAINT fk_rainfall_station FOREIGN KEY (station_id) REFERENCES station (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_rain_1h CHECK (rain_1h >= 0),
  CONSTRAINT chk_rain_24h CHECK (rain_24h >= 0),
  CONSTRAINT chk_rain_total CHECK (rain_total >= 0),
  CONSTRAINT chk_rain_1h_24h CHECK (rain_1h <= rain_24h),
  CONSTRAINT chk_rain_24h_total CHECK (rain_24h <= rain_total)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='降雨监测记录';

-- 4. 天气预报信息
CREATE TABLE weather_forecast (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '预报主键',
  forecast_date DATE NOT NULL COMMENT '预报日期',
  period VARCHAR(10) NOT NULL COMMENT '白天/夜间/全天',
  rain_level VARCHAR(10) NOT NULL COMMENT '预报降雨等级',
  issuer VARCHAR(100) NOT NULL COMMENT '发布单位',
  content VARCHAR(500) NULL COMMENT '预报内容/说明',
  status VARCHAR(10) NOT NULL DEFAULT 'draft' COMMENT '草稿/已发布',
  publish_time DATETIME NULL COMMENT '发布时间',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_forecast_date_period_issuer (forecast_date, period, issuer),
  KEY idx_forecast_date (forecast_date),
  KEY idx_forecast_status (status),
  KEY idx_forecast_level (rain_level),
  CONSTRAINT chk_forecast_period CHECK (period IN ('白天', '夜间', '全天')),
  CONSTRAINT chk_forecast_level CHECK (rain_level IN ('无雨', '小雨', '中雨', '大雨', '暴雨', '大暴雨', '特大暴雨')),
  CONSTRAINT chk_forecast_status CHECK (status IN ('draft', 'published')),
  CONSTRAINT chk_forecast_publish CHECK (
    (status = 'published' AND publish_time IS NOT NULL)
    OR (status = 'draft' AND publish_time IS NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='天气预报信息';

-- 5. 操作日志
CREATE TABLE operation_log (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '日志主键',
  user_id BIGINT UNSIGNED NULL COMMENT '操作用户',
  username VARCHAR(50) NULL COMMENT '操作用户名快照',
  module VARCHAR(30) NOT NULL COMMENT '模块',
  action VARCHAR(40) NOT NULL COMMENT '动作',
  target_type VARCHAR(30) NULL COMMENT '目标类型',
  target_id VARCHAR(50) NULL COMMENT '目标 ID',
  detail VARCHAR(1000) NULL COMMENT '详情',
  ip VARCHAR(45) NULL COMMENT '来源 IP',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (id),
  KEY idx_log_time (created_at),
  KEY idx_log_user (user_id),
  KEY idx_log_module_action (module, action),
  CONSTRAINT fk_log_user FOREIGN KEY (user_id) REFERENCES sys_user (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='操作日志';
