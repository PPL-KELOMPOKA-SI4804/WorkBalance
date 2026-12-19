import { createCrudService } from './crudFactory';

export const trainingParticipationService = createCrudService('/training-participations', {
  list: 'getTrainingParticipations',
  get: 'getTrainingParticipation',
  create: 'createTrainingParticipation',
  update: 'updateTrainingParticipation',
  delete: 'deleteTrainingParticipation',
});
