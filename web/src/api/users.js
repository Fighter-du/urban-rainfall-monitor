import http from './http.js';

export const usersApi = {
  list: (params) => http.get('/users', { params }),
  create: (data) => http.post('/users', data),
  detail: (id) => http.get(`/users/${id}`),
  update: (id, data) => http.put(`/users/${id}`, data),
  resetPassword: (id, data) => http.put(`/users/${id}/password`, data),
};
