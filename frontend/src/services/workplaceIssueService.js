import { createCrudService } from './crudFactory';

export const workplaceIssueService = createCrudService('/workplace-issues', {
  list: 'getIssues',
  get: 'getIssue',
  create: 'createIssue',
  update: 'updateIssue',
  delete: 'deleteIssue',
});
