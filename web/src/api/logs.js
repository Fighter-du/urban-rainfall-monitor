import http from './http.js';

export const logsApi = {
  list: (params) => http.get('/operation-logs', { params }),
};
