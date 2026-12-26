import type { IR } from '@hey-api/openapi-ts';

import type { GetRequestResponseInfoResult } from './getRequestResponseInfo';

import { getRequestResponseInfo } from './getRequestResponseInfo';

export interface GetRequestInfoResult extends GetRequestResponseInfoResult {
  bodySerializer?: 'toFormData' | 'toURLSearchParams';
  hasPathParam: boolean;
  hasRequiredParam: boolean;
}

const getBodySerializer = (body: IR.OperationObject['body']) => {
  if (body?.type === 'form-data') return 'toFormData';
  if (body?.type === 'url-search-params') return 'toURLSearchParams';
};

export const getRequestInfo = (request: IR.OperationObject): GetRequestInfoResult => ({
  ...getRequestResponseInfo(request),
  bodySerializer: getBodySerializer(request.body),
  hasPathParam: !!Object.keys(request.parameters?.path ?? {}).length,
  hasRequiredParam:
    Object.values(request.parameters?.query ?? {}).some((queryParam) => queryParam.required) ||
    Object.values(request.parameters?.path ?? {}).some((pathParam) => pathParam.required) ||
    Object.values(request.parameters?.header ?? {}).some((headerParam) => headerParam.required) ||
    !!request.body?.required
});
