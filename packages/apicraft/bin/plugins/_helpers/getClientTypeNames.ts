import type { InstancePlugin } from '../types';

import { capitalize } from './capitalize';

export const getClientTypeNames = (name: InstancePlugin['name']) => {
  const client = capitalize(name);
  return {
    requestParams: `${client}RequestParams`,
    response: `Apicraft${client}Response`,
    error: `Apicraft${client}Error`
  };
};
