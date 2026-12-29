import { beforeAll } from 'vitest';

import { createTestApi } from './api.mjs';

export const useTestApi = () => {
  const endpoints = { registry: '', osvUrl: '' };
  beforeAll(async () => {
    const api = await createTestApi();
    endpoints.registry = api.registry;
    endpoints.osvUrl = api.osvUrl;
    return api.close;
  });
  return endpoints;
};
