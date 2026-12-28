import nodePath from 'node:path';
import ts from 'typescript';

import {
  capitalize,
  generateRequestName,
  getApicraftImport,
  getApicraftTypeImport,
  getImportInstance,
  getImportRuntimeResponseType,
  getImportTypes,
  getRequestErrorTypeName,
  getRequestFilePath,
  getRequestInfo,
  getRequestParamsType,
  getRequestReturnType,
  hasRuntimeResponseType
} from '@/bin/plugins/helpers';

import type { FetchesPlugin } from '../types';

import {
  addInstanceFile,
  getFetchesRequestCallExpression,
  getFetchesRequestParameterDeclaration
} from '../helpers';

export const composedHandler: FetchesPlugin['Handler'] = ({ plugin }) => {
  if (!plugin.config.runtimeInstancePath) addInstanceFile(plugin);
  const useRuntimeResponseType =
    !!plugin.config.runtimeInstancePath &&
    hasRuntimeResponseType(plugin.config.runtimeInstancePath);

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
    const requestResponseTypeName = `${capitalize(request.id)}Response`;
    const requestErrorTypeName = getRequestErrorTypeName(request.id);

    const requestFolderPath = nodePath.dirname(
      `${plugin.config.generateOutput}/${requestFilePath}`
    );

    // import type { FetchesRequestParams, ... } from '@siberiacancode/apicraft';
    const importApicraftTypes = getApicraftTypeImport([
      'FetchesRequestParams',
      ...(!useRuntimeResponseType ? ['ApicraftFetchesResponse'] : [])
    ]);
    // import type { RequestData, RequestResponse } from 'generated/types.gen';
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
      generateOutput: plugin.config.generateOutput,
      runtimeInstancePath: plugin.config.runtimeInstancePath
    });

    // type RequestParams = FetchesRequestParams<RequestData>;
    const requestParamsType = getRequestParamsType({
      instanceName: 'fetches',
      requestInfo,
      requestDataTypeName,
      requestParamsTypeName
    });

    // Promise<ApicraftFetchesResponse<Response, Error>>
    const requestReturnType = getRequestReturnType({
      useRuntimeResponseType,
      instanceName: 'fetches',
      requestInfo,
      requestResponseTypeName,
      requestErrorTypeName
    });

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
                getFetchesRequestParameterDeclaration({
                  request,
                  requestInfo,
                  requestParamsTypeName
                })
              ],
              requestReturnType,
              ts.factory.createToken(ts.SyntaxKind.EqualsGreaterThanToken),
              // instance.call(method, url, { body?, query?, ...config })
              getFetchesRequestCallExpression({
                request,
                requestInfo,
                groupBy: plugin.config.groupBy
              })
            )
          )
        ],
        ts.NodeFlags.Const
      )
    );

    requestFile.add(importApicraftTypes);
    if (requestInfo.bodySerializer)
      requestFile.add(getApicraftImport([requestInfo.bodySerializer]));
    requestFile.add(importTypes);
    if (useRuntimeResponseType) {
      requestFile.add(
        getImportRuntimeResponseType({
          folderPath: requestFolderPath,
          runtimeInstancePath: plugin.config.runtimeInstancePath!
        })
      );
    }
    requestFile.add(importInstance);
    requestFile.add(requestParamsType);
    requestFile.add(requestFunction);
  });
};
