import http from './http.js';

export const rainfallApi = {
  list: (params) => http.get('/rainfall-records', { params }),
  create: (data) => http.post('/rainfall-records', data),
  update: (id, data) => http.put(`/rainfall-records/${id}`, data),
  remove: (id) => http.delete(`/rainfall-records/${id}`),
  import: (formData) =>
    http.post('/rainfall-records/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  templateUrl: '/api/rainfall-records/import/template',
};
