-- ============================================================
-- 城市降雨监测数据管理系统 - 触发器定义
-- 说明：DELIMITER 为 mysql 命令行客户端指令
-- ============================================================

USE rainfall_monitor;

-- 触发器 1：插入降雨记录前的数据库层校验
DROP TRIGGER IF EXISTS trg_rainfall_before_insert;
DELIMITER $$
CREATE TRIGGER trg_rainfall_before_insert
BEFORE INSERT ON rainfall_record
FOR EACH ROW
BEGIN
  DECLARE v_status TINYINT DEFAULT NULL;

  SELECT status INTO v_status FROM station WHERE id = NEW.station_id;
  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '站点不存在';
  END IF;
  IF v_status = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '站点已停用，不能新增降雨记录';
  END IF;
  IF NEW.monitor_time > NOW() THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '监测时间不能晚于当前时间';
  END IF;
END$$
DELIMITER ;

-- 触发器 2：更新降雨记录前的数据库层校验
DROP TRIGGER IF EXISTS trg_rainfall_before_update;
DELIMITER $$
CREATE TRIGGER trg_rainfall_before_update
BEFORE UPDATE ON rainfall_record
FOR EACH ROW
BEGIN
  DECLARE v_status TINYINT DEFAULT NULL;

  IF NEW.monitor_time > NOW() THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '监测时间不能晚于当前时间';
  END IF;

  -- 允许修改已停用站点的历史记录（只改时间/雨量，不换站点）
  IF NEW.station_id <> OLD.station_id THEN
    SELECT status INTO v_status FROM station WHERE id = NEW.station_id;
    IF v_status IS NULL THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '站点不存在';
    END IF;
    IF v_status = 0 THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '站点已停用，不能新增降雨记录';
    END IF;
  END IF;
END$$
DELIMITER ;
