import api, { buildQueryParams, normalizeResourceId } from './api';

export const departmentService = {
  async getDepartments(params = {}) {
    const response = await api.get('/departments', { params: buildQueryParams(params) });
    return response.data.data;
  },

  async getDepartment(id) {
    const response = await api.get(`/departments/${normalizeResourceId(id)}`);
    return response.data.data;
  },

  async createDepartment(payload) {
    const response = await api.post('/departments', payload);
    return response.data;
  },

  async updateDepartment(id, payload) {
    const response = await api.put(`/departments/${normalizeResourceId(id)}`, payload);
    return response.data;
  },

  async deleteDepartment(id) {
    const response = await api.delete(`/departments/${normalizeResourceId(id)}`);
    return response.data;
  },
};
