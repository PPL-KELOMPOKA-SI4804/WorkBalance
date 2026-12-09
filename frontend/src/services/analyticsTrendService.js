import api from './api';

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
  );
}

export const analyticsTrendService = {
  async getTrends(params = {}) {
    const response = await api.get('/analytics/trends', { params: cleanParams(params) });
    return response.data.data;
  },
};
