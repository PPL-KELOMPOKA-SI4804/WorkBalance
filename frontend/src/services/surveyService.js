import api from './api';
import { createCrudService } from './crudFactory';

export const surveyService = {
  ...createCrudService('/surveys', {
    list: 'getSurveys',
    get: 'getSurvey',
    create: 'createSurvey',
    update: 'updateSurvey',
    delete: 'deleteSurvey',
  }),

  async submitResponse(surveyId, payload) {
    const response = await api.post(`/surveys/${surveyId}/responses`, payload);
    return response.data;
  },

  async updateResponse(surveyId, payload) {
    const response = await api.put(`/surveys/${surveyId}/responses`, payload);
    return response.data;
  },
};
