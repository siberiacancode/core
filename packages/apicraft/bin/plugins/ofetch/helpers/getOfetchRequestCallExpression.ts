import type { IR } from '@hey-api/openapi-ts';

import ts from 'typescript';

import type { GetRequestInfoResult } from '@/bin/plugins/_helpers';
import type { ApicraftOption } from '@/bin/schemas';

import { APICRAFT_TYPE_NAMES } from '@/bin/plugins/_constants';
import { buildRequestParamsPath, getRequestBodyProperty } from '@/bin/plugins/_helpers';

interface GetOfetchRequestCallExpressionParams {
  groupBy: ApicraftOption['groupBy'];
  raw?: boolean;
  request: IR.OperationObject;
  requestInfo: GetRequestInfoResult;
}

// instance.raw(url, options) or instance(url, options)
export const getOfetchRequestCallExpression = ({
  request,
  requestInfo,
  groupBy,
  raw
}: GetOfetchRequestCallExpressionParams) => {
  const instance =
    groupBy === 'class'
      ? ts.factory.createPropertyAccessExpression(
          ts.factory.createThis(),
          ts.factory.createIdentifier('instance')
        )
      : ts.factory.createIdentifier('instance');

  const call = ts.factory.createCallExpression(
    raw ? ts.factory.createPropertyAccessExpression(instance, 'raw') : instance,
    undefined,
    [
      requestInfo.hasPathParam
        ? buildRequestParamsPath(request.path)
        : ts.factory.createStringLiteral(request.path),
      ts.factory.createObjectLiteralExpression(
        [
          ts.factory.createPropertyAssignment(
            ts.factory.createIdentifier('method'),
            ts.factory.createStringLiteral(request.method.toUpperCase())
          ),
          ...getRequestBodyProperty(request.body, requestInfo.bodySerializer, 'body'),
          ...(request.parameters?.query
            ? [
                ts.factory.createShorthandPropertyAssignment(
                  ts.factory.createIdentifier('query'),
                  undefined
                )
              ]
            : []),
          ...(request.parameters?.header
            ? [
                ts.factory.createShorthandPropertyAssignment(
                  ts.factory.createIdentifier('headers'),
                  undefined
                )
              ]
            : []),
          ts.factory.createSpreadAssignment(ts.factory.createIdentifier('config'))
        ],
        true
      )
    ]
  );

  if (!raw) return call;

  // Raw calls always supply both maps, even when the spec declares no errors.
  const response = ts.factory.createTypeReferenceNode(APICRAFT_TYPE_NAMES.response, [
    requestInfo.hasSuccessResponse
      ? ts.factory.createTypeReferenceNode(requestInfo.requestResponseTypeName)
      : ts.factory.createTypeLiteralNode([]),
    requestInfo.hasErrorResponse
      ? ts.factory.createTypeReferenceNode(requestInfo.requestErrorTypeName)
      : ts.factory.createTypeLiteralNode([])
  ]);
  return ts.factory.createAsExpression(
    call,
    ts.factory.createTypeReferenceNode('Promise', [response])
  );
};
