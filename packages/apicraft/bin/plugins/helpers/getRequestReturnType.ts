import ts from 'typescript';

import type { ApicraftInstanceName } from '../../schemas';
import type { GetRequestInfoResult } from './getRequestInfo';

import { capitalize } from './capitalize';

interface GetRequestCallGenericResponseParams {
  instanceName: ApicraftInstanceName;
  requestErrorTypeName: string;
  requestInfo: GetRequestInfoResult;
  requestResponseTypeName: string;
  useRuntimeResponseType: boolean;
}

export const getRequestReturnType = ({
  useRuntimeResponseType,
  instanceName,
  requestInfo,
  requestErrorTypeName,
  requestResponseTypeName
}: GetRequestCallGenericResponseParams) => {
  const responseTypeName = useRuntimeResponseType
    ? 'ApicraftApiResponse'
    : `Apicraft${capitalize(instanceName)}Response`;

  if (useRuntimeResponseType) {
    // A user-defined alias may require both generic arguments without defaults.
    return ts.factory.createTypeReferenceNode('Promise', [
      ts.factory.createTypeReferenceNode(responseTypeName, [
        ts.factory.createTypeReferenceNode(requestResponseTypeName),
        ts.factory.createTypeReferenceNode(requestErrorTypeName)
      ])
    ]);
  }

  if (!requestInfo.hasSuccessResponse && !requestInfo.hasErrorResponse) {
    return ts.factory.createTypeReferenceNode('Promise', [
      ts.factory.createTypeReferenceNode(ts.factory.createIdentifier(responseTypeName))
    ]);
  }

  if (requestInfo.hasSuccessResponse && !requestInfo.hasErrorResponse) {
    return ts.factory.createTypeReferenceNode('Promise', [
      ts.factory.createTypeReferenceNode(ts.factory.createIdentifier(responseTypeName), [
        ts.factory.createTypeReferenceNode(
          ts.factory.createIdentifier(requestResponseTypeName),
          undefined
        )
      ])
    ]);
  }

  if (requestInfo.hasErrorResponse && !requestInfo.hasSuccessResponse) {
    return ts.factory.createTypeReferenceNode('Promise', [
      ts.factory.createTypeReferenceNode(ts.factory.createIdentifier(responseTypeName), [
        ts.factory.createTypeReferenceNode(ts.factory.createIdentifier('never'), undefined),
        ts.factory.createTypeReferenceNode(
          ts.factory.createIdentifier(requestErrorTypeName),
          undefined
        )
      ])
    ]);
  }

  return ts.factory.createTypeReferenceNode('Promise', [
    ts.factory.createTypeReferenceNode(ts.factory.createIdentifier(responseTypeName), [
      ts.factory.createTypeReferenceNode(
        ts.factory.createIdentifier(requestResponseTypeName),
        undefined
      ),
      ts.factory.createTypeReferenceNode(
        ts.factory.createIdentifier(requestErrorTypeName),
        undefined
      )
    ])
  ]);
};
