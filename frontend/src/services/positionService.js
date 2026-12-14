import api, { buildQueryParams, normalizeResourceId } from './api';

export const positionService = {
  async getPositions(params = {}) {
    const response = await api.get('/positions', { params: buildQueryParams(params) });
    return response.data.data;
  },

  async getPosition(id) {
    const response = await api.get(`/positions/${normalizeResourceId(id)}`);
    return response.data.data;
  },

  async createPosition(payload) {
    const response = await api.post('/positions', payload);
    return response.data;
  },

  async updatePosition(id, payload) {
    const response = await api.put(`/positions/${normalizeResourceId(id)}`, payload);
    return response.data;
  },

  async deletePosition(id) {
    const response = await api.delete(`/positions/${normalizeResourceId(id)}`);
    return response.data;
  },
};
