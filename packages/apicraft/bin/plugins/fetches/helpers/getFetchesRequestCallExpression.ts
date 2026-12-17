import ts from 'typescript';

import type { ApicraftOption } from '../../../schemas';
import type { PreparedRequest } from '../../helpers/getRequestInfo';

import { buildRequestParamsPath } from '../../helpers';

interface GetFetchesRequestCallExpressionParams {
  groupBy: ApicraftOption['groupBy'];
  request: PreparedRequest;
}

// instance.call(method, url, { body?, query?, headers?, ...config })
export const getFetchesRequestCallExpression = ({
  request,
  groupBy
}: GetFetchesRequestCallExpressionParams) =>
  ts.factory.createCallExpression(
    groupBy === 'class'
      ? ts.factory.createPropertyAccessExpression(
          ts.factory.createPropertyAccessExpression(
            ts.factory.createThis(),
            ts.factory.createIdentifier('instance')
          ),
          ts.factory.createIdentifier('call')
        )
      : ts.factory.createPropertyAccessExpression(
          ts.factory.createIdentifier('instance'),
          ts.factory.createIdentifier('call')
        ),
    undefined,
    [
      ts.factory.createStringLiteral(request.method.toUpperCase()),
      request.info.hasPathParam
        ? buildRequestParamsPath(request.path)
        : ts.factory.createStringLiteral(request.path),
      ts.factory.createObjectLiteralExpression(
        [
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
