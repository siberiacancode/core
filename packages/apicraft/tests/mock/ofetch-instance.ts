import type { $Fetch, FetchOptions, FetchRequest, ResponseType } from 'ofetch';

import { ofetch } from 'ofetch';

interface Instance extends $Fetch {
  <Data>(request: FetchRequest, options?: FetchOptions<ResponseType>): Promise<Data>;
}

export const instance: Instance = ofetch.create({});

export interface ApicraftApiError<Error, _Status> {
  reason: Error;
}
