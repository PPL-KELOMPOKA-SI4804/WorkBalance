import { createCrudService } from './crudFactory';

export const positionService = createCrudService('/positions', {
  list: 'getPositions',
  get: 'getPosition',
  create: 'createPosition',
  update: 'updatePosition',
  delete: 'deletePosition',
});
