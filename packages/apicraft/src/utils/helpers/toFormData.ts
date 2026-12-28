import { appendFields } from './appendFields';

export const toFormData = <Fields extends object>(fields: Fields): FormData => {
  const form = new FormData();
  appendFields(fields, form);
  return form;
};
