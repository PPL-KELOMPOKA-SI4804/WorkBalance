import api from './api';
import { cleanParams } from './crudFactory';

export const managerDashboardService = {
  async getDashboardSummary(params = {}) {
    const response = await api.get('/dashboard/manager', { params: cleanParams(params) });
    return response.data.data;
  },
};
