// 降雨等级（24 小时雨量口径）
export const RAIN_LEVELS = ['无雨', '小雨', '中雨', '大雨', '暴雨', '大暴雨', '特大暴雨'];

// 预报时段
export const FORECAST_PERIODS = ['白天', '夜间', '全天'];

// 预报状态
export const FORECAST_STATUS = Object.freeze({
  DRAFT: 'draft',
  PUBLISHED: 'published',
});

// 用户角色
export const ROLES = Object.freeze({
  ADMIN: 'admin',
  OPERATOR: 'operator',
});

// 操作日志模块
export const LOG_MODULES = ['AUTH', 'USER', 'STATION', 'RAINFALL', 'FORECAST', 'SYSTEM'];

// 操作日志动作
export const LOG_ACTIONS = [
  'LOGIN',
  'LOGIN_FAILED',
  'LOGOUT',
  'CREATE',
  'UPDATE',
  'DELETE',
  'STATUS',
  'IMPORT',
  'PUBLISH',
  'PASSWORD',
];

// 郑州市常用行政区（前端下拉使用）
export const DISTRICTS = [
  '金水区',
  '中原区',
  '二七区',
  '管城回族区',
  '惠济区',
  '郑东新区',
  '高新区',
  '经开区',
  '航空港区',
  '上街区',
];
