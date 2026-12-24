import { appendFields } from './appendFields';

export const toURLSearchParams = <Fields extends object>(fields: Fields): URLSearchParams => {
  const params = new URLSearchParams();
  appendFields(fields, params);
  return params;
};
