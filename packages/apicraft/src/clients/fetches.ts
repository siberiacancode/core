import type {
  FetchesRequestOptions,
  FetchesResponse,
  ResponseError
} from '@siberiacancode/fetches';

import type { ApicraftResponse, ApicraftStatusMap, EmptyMap } from './status';

export type FetchesRequestParams<Params> = Omit<Params, 'url'> & {
  config?: FetchesRequestOptions;
};

export type ApicraftFetchesResponse<
  Responses extends ApicraftStatusMap = EmptyMap,
  Errors extends ApicraftStatusMap | undefined = undefined
> = FetchesResponse<unknown> & ApicraftResponse<Responses, Errors>;

export type ApicraftFetchesError<Errors extends ApicraftStatusMap> = Omit<
  ResponseError,
  'response'
> & { response: ApicraftFetchesResponse<Errors> };
