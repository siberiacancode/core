import nodePath from 'node:path';
import ts from 'typescript';

import {
  capitalize,
  generateRequestName,
  getApicraftImport,
  getImportInstance,
  getImportTypes,
  getRequestErrorType,
  getRequestFilePath,
  getRequestInfo,
  getRequestParamsType,
  getRequestReturnType,
  getRequestTypeImports
} from '@/bin/plugins/_helpers';

import type { OFetchPlugin } from '../types';

import {
  addInstanceFile,
  getOfetchRequestCallExpression,
  getOfetchRequestParameterDeclaration
} from '../helpers';

export const composedHandler: OFetchPlugin['Handler'] = ({ plugin }) => {
  addInstanceFile(plugin);

  plugin.forEach('operation', (event) => {
    const request = event.operation;
    const requestInfo = getRequestInfo(request);
    const requestName = generateRequestName(request, plugin.config.nameBy);

    const requestFilePath = getRequestFilePath({
      groupBy: plugin.config.groupBy,
      output: plugin.output,
      requestName,
      request
    });

    const requestFile = plugin.createFile({
      id: requestFilePath,
      path: requestFilePath
    });

    const requestParamsTypeName = `${capitalize(requestName)}RequestParams`;
    const requestDataTypeName = `${capitalize(request.id)}Data`;
    const { requestResponseTypeName, requestErrorTypeName } = requestInfo;

    const requestFolderPath = nodePath.dirname(
      `${plugin.config.generateOutput}/${requestFilePath}`
    );

    // import type { OfetchRequestParams, ... } from '@siberiacancode/apicraft';
    // import type { ApicraftResponse, ApicraftError } from './instance.gen';
    const importApicraftTypes = getRequestTypeImports({
      plugin,
      folderPath: requestFolderPath,
      hasErrors: requestInfo.hasErrorResponse
    });
    // import type { RequestData, RequestResponses, RequestErrors } from 'generated/types.gen';
    const importTypes = getImportTypes({
      typeNames: [
        requestDataTypeName,
        ...(requestInfo.hasSuccessResponse ? [requestResponseTypeName] : []),
        ...(requestInfo.hasErrorResponse ? [requestErrorTypeName] : [])
      ],
      folderPath: requestFolderPath,
      generateOutput: plugin.config.generateOutput
    });

    // import { instance } from "../../instance.gen";
    const importInstance = getImportInstance({
      folderPath: requestFolderPath,
      output: plugin.output,
      generateOutput: plugin.config.generateOutput
    });

    // type RequestParams = OfetchRequestParams<RequestData>;
    const requestParamsType = getRequestParamsType({
      instanceName: plugin.name,
      requestInfo,
      requestDataTypeName,
      requestParamsTypeName
    });

    const requestReturnType = plugin.config.raw
      ? undefined
      : getRequestReturnType({ ...requestInfo, hasErrorResponse: false });

    // export const request = ({ path, body, query, config }) => ...
    const requestFunction = ts.factory.createVariableStatement(
      [ts.factory.createModifier(ts.SyntaxKind.ExportKeyword)],
      ts.factory.createVariableDeclarationList(
        [
          ts.factory.createVariableDeclaration(
            ts.factory.createIdentifier(requestName),
            undefined,
            undefined,
            ts.factory.createArrowFunction(
              undefined,
              undefined,
              [
                // ({ path, body, query, config }: RequestParams)
                getOfetchRequestParameterDeclaration({
                  request,
                  requestInfo,
                  requestParamsTypeName
                })
              ],
              requestReturnType,
              ts.factory.createToken(ts.SyntaxKind.EqualsGreaterThanToken),
              // instance(url, { method, body?, query?, ...config })
              getOfetchRequestCallExpression({
                request,
                requestInfo,
                groupBy: plugin.config.groupBy,
                raw: plugin.config.raw
              })
            )
          )
        ],
        ts.NodeFlags.Const
      )
    );

    requestFile.add(...importApicraftTypes);
    if (requestInfo.bodySerializer)
      requestFile.add(getApicraftImport([requestInfo.bodySerializer]));
    requestFile.add(importTypes);
    requestFile.add(importInstance);
    requestFile.add(requestParamsType);
    if (requestInfo.hasErrorResponse) {
      requestFile.add(getRequestErrorType(requestName, requestErrorTypeName));
    }
    requestFile.add(requestFunction);
  });
};
