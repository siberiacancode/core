import type { AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';

import type { ApicraftResponse, ApicraftStatusMap, EmptyMap } from './status';

export type AxiosRequestParams<Params> = Omit<Params, 'url'> & {
  config?: Partial<AxiosRequestConfig>;
};

export type ApicraftAxiosResponse<
  Responses extends ApicraftStatusMap = EmptyMap,
  Errors extends ApicraftStatusMap | undefined = undefined
> = AxiosResponse<unknown> & ApicraftResponse<Responses, Errors>;

export type ApicraftAxiosError<Errors extends ApicraftStatusMap> = Omit<
  AxiosError<Errors[keyof Errors]>,
  'response'
> & {
  response?: ApicraftAxiosResponse<Errors>;
};
