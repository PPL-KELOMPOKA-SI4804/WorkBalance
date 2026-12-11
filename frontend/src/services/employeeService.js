import api, { buildQueryParams, normalizeResourceId } from './api';
import { departmentService } from './departmentService';
import { positionService } from './positionService';

export const employeeService = {
  async getEmployees(params = {}) {
    const response = await api.get('/employees', { params: buildQueryParams(params) });
    return response.data.data;
  },

  async getEmployee(id) {
    const response = await api.get(`/employees/${normalizeResourceId(id)}`);
    return response.data.data;
  },

  async createEmployee(payload) {
    const response = await api.post('/employees', payload);
    return response.data;
  },

  async updateEmployee(id, payload) {
    const response = await api.put(`/employees/${normalizeResourceId(id)}`, payload);
    return response.data;
  },

  async deleteEmployee(id) {
    const response = await api.delete(`/employees/${normalizeResourceId(id)}`);
    return response.data;
  },

  async getEmploymentTypes() {
    const response = await api.get('/employment-types');
    return response.data.data;
  },

  async createEmploymentType(payload) {
    const response = await api.post('/employment-types', payload);
    return response.data;
  },

  async updateEmploymentType(id, payload) {
    const response = await api.put(`/employment-types/${normalizeResourceId(id)}`, payload);
    return response.data;
  },

  async deleteEmploymentType(id) {
    const response = await api.delete(`/employment-types/${normalizeResourceId(id)}`);
    return response.data;
  },

  async getDepartments(params = {}) {
    return departmentService.getDepartments(params);
  },

  async getPositions(params = {}) {
    return positionService.getPositions(params);
  },
};
