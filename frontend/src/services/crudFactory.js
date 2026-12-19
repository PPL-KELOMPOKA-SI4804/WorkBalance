import api, { buildQueryParams, normalizeResourceId } from './api';

/**
 * Strip empty-string, null, and undefined entries (and trim strings) before sending API query/body params.
 */
export function cleanParams(params = {}) {
  return buildQueryParams(params);
}

/**
 * Build a standardized REST CRUD service object preserving WorkBalance's response shapes:
 * - list/get return `response.data.data`
 * - create/update/delete return `response.data`
 */
export function createCrudService(basePath, names) {
  const service = {};

  if (names.list) {
    service[names.list] = async (params = {}) => {
      const response = await api.get(basePath, { params: cleanParams(params) });
      return response.data.data;
    };
  }

  if (names.get) {
    service[names.get] = async (id) => {
      const response = await api.get(`${basePath}/${normalizeResourceId(id)}`);
      return response.data.data;
    };
  }

  if (names.create) {
    service[names.create] = async (payload) => {
      const response = await api.post(basePath, payload);
      return response.data;
    };
  }

  if (names.update) {
    service[names.update] = async (id, payload) => {
      const response = await api.put(`${basePath}/${normalizeResourceId(id)}`, payload);
      return response.data;
    };
  }

  if (names.delete) {
    service[names.delete] = async (id) => {
      const response = await api.delete(`${basePath}/${normalizeResourceId(id)}`);
      return response.data;
    };
  }

  return service;
}
