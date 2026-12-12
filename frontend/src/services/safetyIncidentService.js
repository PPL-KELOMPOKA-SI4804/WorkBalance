import api from './api';

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
  );
}

export const safetyIncidentService = {
  async getSafetyIncidents(params = {}) {
    const response = await api.get('/safety-incidents', { params: cleanParams(params) });
    return response.data.data;
  },

  async getSafetyIncident(id) {
    const response = await api.get(`/safety-incidents/${id}`);
    return response.data.data;
  },

  async createSafetyIncident(payload) {
    const response = await api.post('/safety-incidents', payload);
    return response.data;
  },

  async updateSafetyIncident(id, payload) {
    const response = await api.put(`/safety-incidents/${id}`, payload);
    return response.data;
  },

  async deleteSafetyIncident(id) {
    const response = await api.delete(`/safety-incidents/${id}`);
    return response.data;
  },
};
