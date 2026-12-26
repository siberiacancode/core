import type {
  FetchesRequestOptions,
  FetchesResponse,
  ResponseError
} from '@siberiacancode/fetches';
import type { AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';
import type { FetchError, FetchOptions } from 'ofetch';

export type FetchesRequestParams<Params> = Omit<Params, 'url'> & {
  config?: FetchesRequestOptions;
};

export type AxiosRequestParams<Params> = Omit<Params, 'url'> & {
  config?: Partial<AxiosRequestConfig>;
};

export type OfetchRequestParams<Params> = Omit<Params, 'url'> & {
  config?: Partial<FetchOptions>;
};

export type ApicraftApiData<Data, _Status = number> = Data;
export type ApicraftApiError<Error, _Status = number> = Error;
export type ApicraftApiResponse<Response> = Response;

type Digit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type StatusGroup = 1 | 2 | 3 | 4 | 5;

type StatusRange<Group extends StatusGroup> =
  `${Group}${Digit}${Digit}` extends `${infer Code extends number}` ? Code : never;

type DeclaredStatuses<Key> = Key extends `${infer Group extends StatusGroup}XX`
  ? StatusRange<Group>
  : Key;

type ResolveStatus<Status, Keys> = Status extends number
  ? Status
  : Status extends 'default'
    ? Exclude<StatusRange<StatusGroup>, DeclaredStatuses<Keys>>
    : Status extends `${infer Group extends StatusGroup}XX`
      ? Exclude<StatusRange<Group>, Keys>
      : number;

export type ApicraftStatusMap = Record<number, unknown>;
type EmptyMap = Record<never, never>;

export type ApicraftResponse<Responses> = keyof Responses extends never
  ? { status: number; data: unknown }
  : {
      [Status in keyof Responses]: {
        status: ResolveStatus<Status, keyof Responses>;
        data: Responses[Status];
      };
    }[keyof Responses];

export type ApicraftAxiosResponse<
  Responses extends ApicraftStatusMap = EmptyMap,
  Errors extends ApicraftStatusMap = EmptyMap
> = AxiosResponse<unknown> & ApicraftResponse<Responses & Errors>;

export type ApicraftFetchesResponse<
  Responses extends ApicraftStatusMap = EmptyMap,
  Errors extends ApicraftStatusMap = EmptyMap
> = FetchesResponse<unknown> & ApicraftResponse<Responses & Errors>;

export type ApicraftOfetchResponse<
  Responses extends ApicraftStatusMap = EmptyMap,
  Errors extends ApicraftStatusMap = EmptyMap
> = ApicraftResponse<Responses & Errors>['data'];

export type ApicraftFetchesError<Errors extends ApicraftStatusMap> = Omit<
  ResponseError,
  'response'
> & { response: ApicraftFetchesResponse<Errors> };

export type ApicraftAxiosError<Errors extends ApicraftStatusMap> = Omit<
  AxiosError<Errors[keyof Errors]>,
  'response'
> & {
  response?: ApicraftAxiosResponse<Errors>;
};

export type ApicraftOfetchError<Errors extends ApicraftStatusMap> = {
  [Status in keyof Errors]: FetchError<Errors[Status]> & {
    status: ResolveStatus<Status, keyof Errors>;
  };
}[keyof Errors];
