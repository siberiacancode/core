import type { FetchesResponse, RequestOptions } from '@siberiacancode/fetches';
import type { AxiosRequestConfig, AxiosResponse } from 'axios';
import type { FetchOptions } from 'ofetch';

export type ApicraftFetchesRequestParams<Params> = Omit<Params, 'url'> & {
  config?: RequestOptions;
};

export type ApicraftAxiosRequestParams<Params> = Omit<Params, 'url'> & {
  config?: Partial<AxiosRequestConfig>;
};

export type ApicraftOfetchRequestParams<Params> = Omit<Params, 'url'> & {
  config?: Partial<FetchOptions>;
};

export type ApicraftAxiosResponse<Data = never, Error = never> = AxiosResponse<Data | Error>;
export type ApicraftFetchesResponse<Data = never, Error = never> = FetchesResponse<Data | Error>;
export type ApicraftOfetchResponse<Data = never, Error = never> = Data | Error;
