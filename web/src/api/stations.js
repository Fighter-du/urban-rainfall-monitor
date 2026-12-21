import http from './http.js';

export const stationsApi = {
  list: (params) => http.get('/stations', { params }),
  options: (params) => http.get('/stations/options', { params }),
  detail: (id) => http.get(`/stations/${id}`),
  create: (data) => http.post('/stations', data),
  update: (id, data) => http.put(`/stations/${id}`, data),
  updateStatus: (id, status) => http.patch(`/stations/${id}/status`, { status }),
  remove: (id) => http.delete(`/stations/${id}`),
};
