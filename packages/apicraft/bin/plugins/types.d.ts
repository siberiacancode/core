import type { AxiosPlugin } from './axios/types';
import type { FetchesPlugin } from './fetches/types';
import type { OFetchPlugin } from './ofetch/types';

export type InstancePlugin =
  | AxiosPlugin['Instance']
  | FetchesPlugin['Instance']
  | OFetchPlugin['Instance'];
