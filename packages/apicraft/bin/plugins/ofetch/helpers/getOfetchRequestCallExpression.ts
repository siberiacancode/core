import ts from 'typescript';

import type { ApicraftOption } from '../../../schemas';
import type { PreparedRequest } from '../../helpers/getRequestInfo';

import { buildRequestParamsPath } from '../../helpers';

interface GetOfetchRequestCallExpressionParams {
  groupBy: ApicraftOption['groupBy'];
  request: PreparedRequest;
}

// instance(url, { method, body?, query?, headers?, ...config })
export const getOfetchRequestCallExpression = ({
  request,
  groupBy
}: GetOfetchRequestCallExpressionParams) =>
  ts.factory.createCallExpression(
    groupBy === 'class'
      ? ts.factory.createPropertyAccessExpression(
          ts.factory.createThis(),
          ts.factory.createIdentifier('instance')
        )
      : ts.factory.createIdentifier('instance'),
    undefined,
    [
      request.info.hasPathParam
        ? buildRequestParamsPath(request.path)
        : ts.factory.createStringLiteral(request.path),
      ts.factory.createObjectLiteralExpression(
        [
          ts.factory.createPropertyAssignment(
            ts.factory.createIdentifier('method'),
            ts.factory.createStringLiteral(request.method.toUpperCase())
          ),
          ...(request.info.hasBody
            ? [
                ts.factory.createShorthandPropertyAssignment(
                  ts.factory.createIdentifier('body'),
                  undefined
                )
              ]
            : []),
          ...(request.info.hasQueryParam
            ? [
                ts.factory.createShorthandPropertyAssignment(
                  ts.factory.createIdentifier('query'),
                  undefined
                )
              ]
            : []),
          ...(request.info.hasHeaderParam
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
