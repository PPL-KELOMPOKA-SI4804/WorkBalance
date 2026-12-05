import api from './api';

export const positionService = {
  async getPositions(params = {}) {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
    );
    const response = await api.get('/positions', { params: cleaned });
    return response.data.data;
  },

  async getPosition(id) {
    const response = await api.get(`/positions/${id}`);
    return response.data.data;
  },

  async createPosition(payload) {
    const response = await api.post('/positions', payload);
    return response.data;
  },

  async updatePosition(id, payload) {
    const response = await api.put(`/positions/${id}`, payload);
    return response.data;
  },

  async deletePosition(id) {
    const response = await api.delete(`/positions/${id}`);
    return response.data;
  },
};
