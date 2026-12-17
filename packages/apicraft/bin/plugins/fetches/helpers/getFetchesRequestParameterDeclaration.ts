import ts from 'typescript';

import type { GetRequestInfoResult } from '../../helpers';

interface GetFetchesRequestParameterDeclarationParams {
  requestInfo: GetRequestInfoResult;
  requestParamsTypeName: string;
}

// ({ config, body, query, path, headers }: RequestParams)
export const getFetchesRequestParameterDeclaration = ({
  requestInfo,
  requestParamsTypeName
}: GetFetchesRequestParameterDeclarationParams) =>
  ts.factory.createParameterDeclaration(
    undefined,
    undefined,
    ts.factory.createObjectBindingPattern([
      ts.factory.createBindingElement(
        undefined,
        undefined,
        ts.factory.createIdentifier('config'),
        undefined
      ),
      ...(requestInfo.hasBody
        ? [
            ts.factory.createBindingElement(
              undefined,
              undefined,
              ts.factory.createIdentifier('body'),
              undefined
            )
          ]
        : []),
      ...(requestInfo.hasQueryParam
        ? [
            ts.factory.createBindingElement(
              undefined,
              undefined,
              ts.factory.createIdentifier('query'),
              undefined
            )
          ]
        : []),
      ...(requestInfo.hasPathParam
        ? [
            ts.factory.createBindingElement(
              undefined,
              undefined,
              ts.factory.createIdentifier('path'),
              undefined
            )
          ]
        : []),
      ...(requestInfo.hasHeaderParam
        ? [
            ts.factory.createBindingElement(
              undefined,
              undefined,
              ts.factory.createIdentifier('headers'),
              undefined
            )
          ]
        : [])
    ]),
    undefined,
    ts.factory.createTypeReferenceNode(
      ts.factory.createIdentifier(requestParamsTypeName),
      undefined
    ),
    !requestInfo.hasRequiredParam ? ts.factory.createObjectLiteralExpression([], false) : undefined
  );
