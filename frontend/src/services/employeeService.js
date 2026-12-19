import { createCrudService } from './crudFactory';
import { departmentService } from './departmentService';
import { positionService } from './positionService';

export const employeeService = {
  ...createCrudService('/employees', {
    list: 'getEmployees',
    get: 'getEmployee',
    create: 'createEmployee',
    update: 'updateEmployee',
    delete: 'deleteEmployee',
  }),
  ...createCrudService('/employment-types', {
    list: 'getEmploymentTypes',
    create: 'createEmploymentType',
    update: 'updateEmploymentType',
    delete: 'deleteEmploymentType',
  }),
  async getDepartments(params = {}) {
    return departmentService.getDepartments(params);
  },
  async getPositions(params = {}) {
    return positionService.getPositions(params);
  },
};
