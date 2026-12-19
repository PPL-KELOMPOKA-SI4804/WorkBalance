import { createCrudService } from './crudFactory';

export const improvementActionService = createCrudService('/improvement-actions', {
  list: 'getImprovementActions',
  get: 'getImprovementAction',
  create: 'createImprovementAction',
  update: 'updateImprovementAction',
  delete: 'deleteImprovementAction',
});
