import { createCrudService } from './crudFactory';

export const safetyIncidentService = createCrudService('/safety-incidents', {
  list: 'getSafetyIncidents',
  get: 'getSafetyIncident',
  create: 'createSafetyIncident',
  update: 'updateSafetyIncident',
  delete: 'deleteSafetyIncident',
});
