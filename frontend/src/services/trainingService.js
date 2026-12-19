import { createCrudService } from './crudFactory';

export const trainingService = createCrudService('/trainings', {
  list: 'getTrainings',
  get: 'getTraining',
  create: 'createTraining',
  update: 'updateTraining',
  delete: 'deleteTraining',
});
