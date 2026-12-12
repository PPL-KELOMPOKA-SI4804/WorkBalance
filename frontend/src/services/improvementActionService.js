import api from './api';

export const improvementActionService = {
  async getImprovementActions(params = {}) {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
    );
    const response = await api.get('/improvement-actions', { params: cleaned });
    return response.data.data;
  },

  async getImprovementAction(id) {
    const response = await api.get(`/improvement-actions/${id}`);
    return response.data.data;
  },

  async createImprovementAction(payload) {
    const response = await api.post('/improvement-actions', payload);
    return response.data;
  },

  async updateImprovementAction(id, payload) {
    const response = await api.put(`/improvement-actions/${id}`, payload);
    return response.data;
  },

  async deleteImprovementAction(id) {
    const response = await api.delete(`/improvement-actions/${id}`);
    return response.data;
  },
};
