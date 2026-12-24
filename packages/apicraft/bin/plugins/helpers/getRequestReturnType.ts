import ts from 'typescript';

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
    ts.factory.createTypeReferenceNode('ApiResponse', types.length ? types : undefined)
  ]);
};
