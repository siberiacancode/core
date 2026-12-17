import ts from 'typescript';

import type { ApicraftOption } from '../../../schemas';
import type { PreparedRequest } from '../../helpers/getRequestInfo';

import { buildRequestParamsPath } from '../../helpers';

interface GetAxiosRequestCallExpressionParams {
  groupBy: ApicraftOption['groupBy'];
  request: PreparedRequest;
}

// instance.request({ method, url, data, params, headers })
export const getAxiosRequestCallExpression = ({
  request,
  groupBy
}: GetAxiosRequestCallExpressionParams) =>
  ts.factory.createCallExpression(
    groupBy === 'class'
      ? ts.factory.createPropertyAccessExpression(
          ts.factory.createPropertyAccessExpression(
            ts.factory.createThis(),
            ts.factory.createIdentifier('instance')
          ),
          ts.factory.createIdentifier('request')
        )
      : ts.factory.createPropertyAccessExpression(
          ts.factory.createIdentifier('instance'),
          ts.factory.createIdentifier('request')
        ),
    undefined,
    [
      ts.factory.createObjectLiteralExpression(
        [
          ts.factory.createPropertyAssignment(
            ts.factory.createIdentifier('method'),
            ts.factory.createStringLiteral(request.method.toUpperCase())
          ),
          ts.factory.createPropertyAssignment(
            ts.factory.createIdentifier('url'),
            request.info.hasPathParam
              ? buildRequestParamsPath(request.path)
              : ts.factory.createStringLiteral(request.path)
          ),
          ...(request.info.hasBody
            ? [
                ts.factory.createPropertyAssignment(
                  ts.factory.createIdentifier('data'),
                  ts.factory.createIdentifier('body')
                )
              ]
            : []),
          ...(request.info.hasQueryParam
            ? [
                ts.factory.createPropertyAssignment(
                  ts.factory.createIdentifier('params'),
                  ts.factory.createIdentifier('query')
                )
              ]
            : []),
          ...(request.info.hasHeaderParam
            ? [
                ts.factory.createPropertyAssignment(
                  ts.factory.createIdentifier('headers'),
                  ts.factory.createIdentifier('headers')
                )
              ]
            : []),
          ts.factory.createSpreadAssignment(ts.factory.createIdentifier('config'))
        ],
        true
      )
    ]
  );
