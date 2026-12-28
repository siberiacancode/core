import ts from 'typescript';

import type { GetRequestInfoResult } from './getRequestInfo';

import { APICRAFT_TYPE_NAMES } from '../_constants';

interface GetRequestCallGenericResponseParams {
  requestErrorTypeName: string;
  requestInfo: GetRequestInfoResult;
  requestResponseTypeName: string;
}

export const getRequestCallGenericResponse = ({
  requestInfo,
  requestErrorTypeName,
  requestResponseTypeName
}: GetRequestCallGenericResponseParams) => {
  if (!requestInfo.hasSuccessResponse && !requestInfo.hasErrorResponse) return;

  if (requestInfo.hasSuccessResponse && !requestInfo.hasErrorResponse) {
    return [
      ts.factory.createTypeReferenceNode(APICRAFT_TYPE_NAMES.response, [
        ts.factory.createTypeReferenceNode(
          ts.factory.createIdentifier(requestResponseTypeName),
          undefined
        )
      ])
    ];
  }

  if (requestInfo.hasErrorResponse && !requestInfo.hasSuccessResponse) {
    return [
      ts.factory.createTypeReferenceNode(APICRAFT_TYPE_NAMES.response, [
        ts.factory.createTypeReferenceNode(ts.factory.createIdentifier('never'), undefined),
        ts.factory.createTypeReferenceNode(
          ts.factory.createIdentifier(requestErrorTypeName),
          undefined
        )
      ])
    ];
  }

  return [
    ts.factory.createUnionTypeNode([
      ts.factory.createTypeReferenceNode(APICRAFT_TYPE_NAMES.response, [
        ts.factory.createTypeReferenceNode(
          ts.factory.createIdentifier(requestResponseTypeName),
          undefined
        ),
        ts.factory.createTypeReferenceNode(
          ts.factory.createIdentifier(requestErrorTypeName),
          undefined
        )
      ])
    ])
  ];
};
