import { createCrudService } from './crudFactory';

export const taskAssignmentService = createCrudService('/task-assignments', {
  list: 'getTaskAssignments',
  get: 'getTaskAssignment',
  create: 'createTaskAssignment',
  update: 'updateTaskAssignment',
  delete: 'deleteTaskAssignment',
});
