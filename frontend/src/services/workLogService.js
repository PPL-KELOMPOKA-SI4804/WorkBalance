import { createCrudService } from './crudFactory';

export const workLogService = createCrudService('/work-logs', {
  list: 'getWorkLogs',
  get: 'getWorkLog',
  create: 'createWorkLog',
  update: 'updateWorkLog',
  delete: 'deleteWorkLog',
});
