import type { FetchError, FetchOptions, FetchResponse } from 'ofetch';

import type { ApicraftResponse, ApicraftStatusMap, EmptyMap, ResolveStatus } from './status';

export type OfetchRequestParams<Params> = Omit<Params, 'url'> & {
  config?: FetchOptions;
};

// Distribute over the status union before replacing data with ofetch's optional _data.
type RawResponse<Result> = Result extends { status: infer Status; data: infer Data }
  ? FetchResponse<Data> & { status: Status }
  : never;

export type ApicraftOfetchResponse<
  Responses extends ApicraftStatusMap = EmptyMap,
  Errors extends ApicraftStatusMap | undefined = undefined
> = Errors extends undefined
  ? ApicraftOfetchData<Responses>
  : RawResponse<ApicraftResponse<Responses, Errors>>;

export type ApicraftOfetchData<Responses extends ApicraftStatusMap = EmptyMap> =
  ApicraftResponse<Responses>['data'];

export type ApicraftOfetchError<Errors extends ApicraftStatusMap> = {
  [Status in keyof Errors]: FetchError<Errors[Status]> & {
    status: ResolveStatus<Status, keyof Errors>;
  };
}[keyof Errors];
