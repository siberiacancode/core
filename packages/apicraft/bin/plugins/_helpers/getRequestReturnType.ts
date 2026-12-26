import ts from 'typescript';

import { APICRAFT_TYPE_NAMES } from '../_constants';

interface GetRequestReturnTypeParams {
  hasErrorResponse: boolean;
  hasSuccessResponse: boolean;
  requestErrorTypeName: string;
  requestResponseTypeName: string;
}

export const getRequestReturnType = ({
  requestResponseTypeName,
  requestErrorTypeName,
  hasSuccessResponse,
  hasErrorResponse
}: GetRequestReturnTypeParams) => {
  const types: ts.TypeNode[] = [];
  if (hasSuccessResponse) {
    types.push(ts.factory.createTypeReferenceNode(requestResponseTypeName));
  } else if (hasErrorResponse) {
    types.push(ts.factory.createTypeLiteralNode([]));
  }
  if (hasErrorResponse) {
    types.push(ts.factory.createTypeReferenceNode(requestErrorTypeName));
  }

  return ts.factory.createTypeReferenceNode('Promise', [
    ts.factory.createTypeReferenceNode(
      APICRAFT_TYPE_NAMES.response,
      types.length ? types : undefined
    )
  ]);
};
