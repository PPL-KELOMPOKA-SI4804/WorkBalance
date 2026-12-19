import { createCrudService } from './crudFactory';

export const departmentService = createCrudService('/departments', {
  list: 'getDepartments',
  get: 'getDepartment',
  create: 'createDepartment',
  update: 'updateDepartment',
  delete: 'deleteDepartment',
});
