import api from './api';

export const recommendationService = {
  async getRecommendations(params = {}) {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
    );
    const response = await api.get('/recommendations', { params: cleaned });
    return response.data.data;
  },

  async generateRecommendations(payload = {}) {
    const cleaned = Object.fromEntries(
      Object.entries(payload).filter(([, value]) => value !== '' && value !== null && value !== undefined)
    );
    const response = await api.post('/recommendations', cleaned);
    return response.data;
  },
};
