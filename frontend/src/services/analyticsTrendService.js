import api from './api';
import { cleanParams } from './crudFactory';

export const analyticsTrendService = {
  async getTrends(params = {}) {
    const response = await api.get('/analytics/trends', { params: cleanParams(params) });
    return response.data.data;
  },
};
