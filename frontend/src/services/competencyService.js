import api from './api';

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
  );
}

export const competencyService = {
  async getCompetencies(params = {}) {
    const response = await api.get('/competencies', { params: cleanParams(params) });
    return response.data.data;
  },

  async getCompetency(id) {
    const response = await api.get(`/competencies/${id}`);
    return response.data.data;
  },

  async createCompetency(payload) {
    const response = await api.post('/competencies', payload);
    return response.data;
  },

  async updateCompetency(id, payload) {
    const response = await api.put(`/competencies/${id}`, payload);
    return response.data;
  },

  async deleteCompetency(id) {
    const response = await api.delete(`/competencies/${id}`);
    return response.data;
  },

  async getEmployeeCompetencies(params = {}) {
    const response = await api.get('/employee-competencies', { params: cleanParams(params) });
    return response.data.data;
  },

  async getEmployeeCompetency(id) {
    const response = await api.get(`/employee-competencies/${id}`);
    return response.data.data;
  },

  async createEmployeeCompetency(payload) {
    const response = await api.post('/employee-competencies', payload);
    return response.data;
  },

  async updateEmployeeCompetency(id, payload) {
    const response = await api.put(`/employee-competencies/${id}`, payload);
    return response.data;
  },

  async deleteEmployeeCompetency(id) {
    const response = await api.delete(`/employee-competencies/${id}`);
    return response.data;
  },
};
