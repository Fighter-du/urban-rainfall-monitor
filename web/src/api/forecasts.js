import http from './http.js';

export const forecastsApi = {
  list: (params) => http.get('/forecasts', { params }),
  create: (data) => http.post('/forecasts', data),
  update: (id, data) => http.put(`/forecasts/${id}`, data),
  publish: (id) => http.post(`/forecasts/${id}/publish`),
  remove: (id) => http.delete(`/forecasts/${id}`),
};
