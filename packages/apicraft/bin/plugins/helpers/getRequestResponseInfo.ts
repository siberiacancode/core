import type { IR } from '@hey-api/openapi-ts';

import { capitalize } from './capitalize';

export interface GetRequestResponseInfoResult {
  hasErrorResponse: boolean;
  hasSuccessResponse: boolean;
  requestErrorTypeName: string;
  requestResponseTypeName: string;
}

export const getRequestResponseInfo = ({
  id,
  responses = {}
}: IR.OperationObject): GetRequestResponseInfoResult => {
  const name = capitalize(id);
  let hasSuccessResponse = false;
  let hasErrorResponse = false;

  for (const [code, response] of Object.entries(responses)) {
    if (!response) continue;
    if (code.startsWith('2')) hasSuccessResponse = true;
    if (/^[45]/.test(code)) hasErrorResponse = true;
  }

  const fallback = responses.default?.schema;
  if (fallback) {
    const description = `${fallback.description ?? ''} ${fallback.$ref ?? ''}`;
    const isSuccess = !hasSuccessResponse || /success/i.test(description);
    if (isSuccess) hasSuccessResponse = true;
    if (!isSuccess || /error|problem/i.test(description)) hasErrorResponse = true;
  }

  return {
    hasSuccessResponse,
    hasErrorResponse,
    requestResponseTypeName: `${name}Responses`,
    requestErrorTypeName: `${name}Errors`
  };
};
