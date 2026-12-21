import http from './http.js';

export const statsApi = {
  overview: (params) => http.get('/stats/overview', { params }),
  stationSummary: (params) => http.get('/stats/station-summary', { params }),
  trend: (params) => http.get('/stats/trend', { params }),
};
