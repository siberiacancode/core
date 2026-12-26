import type { IR } from '@hey-api/openapi-ts';

import ts from 'typescript';

import type { GetRequestInfoResult } from './getRequestInfo';

export const getRequestBodyProperty = (
  body: IR.OperationObject['body'],
  serializer: GetRequestInfoResult['bodySerializer'],
  key: 'body' | 'data'
) => {
  if (!body) return [];
  const value = ts.factory.createIdentifier('body');
  if (!serializer) {
    return [
      key === 'body'
        ? ts.factory.createShorthandPropertyAssignment(value)
        : ts.factory.createPropertyAssignment(key, value)
    ];
  }

  const serialized = ts.factory.createCallExpression(
    ts.factory.createIdentifier(serializer),
    undefined,
    [value]
  );
  const property = ts.factory.createPropertyAssignment(key, serialized);
  if (body.required) return [property];

  return [
    ts.factory.createSpreadAssignment(
      ts.factory.createParenthesizedExpression(
        ts.factory.createLogicalAnd(value, ts.factory.createObjectLiteralExpression([property]))
      )
    )
  ];
};
