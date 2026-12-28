import { capitalize } from './capitalize';

export const getRequestErrorTypeName = (requestName: string) =>
  `${capitalize(requestName)}RequestError`;
