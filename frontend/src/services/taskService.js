import { createCrudService } from './crudFactory';

export const taskService = createCrudService('/tasks', {
  list: 'getTasks',
  get: 'getTask',
  create: 'createTask',
  update: 'updateTask',
  delete: 'deleteTask',
});
