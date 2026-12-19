import { createCrudService } from './crudFactory';

export const competencyService = {
  ...createCrudService('/competencies', {
    list: 'getCompetencies',
    get: 'getCompetency',
    create: 'createCompetency',
    update: 'updateCompetency',
    delete: 'deleteCompetency',
  }),
  ...createCrudService('/employee-competencies', {
    list: 'getEmployeeCompetencies',
    get: 'getEmployeeCompetency',
    create: 'createEmployeeCompetency',
    update: 'updateEmployeeCompetency',
    delete: 'deleteEmployeeCompetency',
  }),
};
