import api from './api';
import { cleanParams } from './crudFactory';

export const recommendationService = {
  async getRecommendations(params = {}) {
    const response = await api.get('/recommendations', { params: cleanParams(params) });
    return response.data.data;
  },

  async generateRecommendations(payload = {}) {
    const response = await api.post('/recommendations', cleanParams(payload));
    return response.data;
  },
};
