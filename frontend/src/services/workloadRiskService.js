import api from './api';
import { cleanParams, createCrudService } from './crudFactory';

export const workloadRiskService = {
  ...createCrudService('/analytics/workload-risk', {
    list: 'getWorkloadRisks',
    get: 'getWorkloadRisk',
  }),

  async recalculateWorkloadRisks(payload = {}) {
    const response = await api.post('/analytics/workload-risk', cleanParams(payload));
    return response.data;
  },
};
