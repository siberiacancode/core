import nodePath from 'node:path';
import ts from 'typescript';

import type { AxiosPlugin } from '../types';

import {
  capitalize,
  getApicraftTypeImport,
  getImportInstance,
  getImportRuntimeResponseType,
  getImportTypes,
  getRequestFilePath,
  getRequestParamsType,
  getRequestReturnType,
  hasRuntimeResponseType
} from '../../helpers';
import {
  addInstanceFile,
  getAxiosRequestCallExpression,
  getAxiosRequestParameterDeclaration
} from '../helpers';

export const composedHandler: (plugin: AxiosPlugin) => void = (plugin) => {
  if (!plugin.config.runtimeInstancePath) addInstanceFile(plugin);
  const useRuntimeResponseType =
    !!plugin.config.runtimeInstancePath &&
    hasRuntimeResponseType(plugin.config.runtimeInstancePath);

  plugin.requests.forEach((request) => {
    const requestInfo = request.info;
    const requestName = request.requestName;

    const requestFilePath = getRequestFilePath({
      groupBy: plugin.config.groupBy,
      output: '.',
      request
    });

    const requestFile = plugin.createFile(requestFilePath);

    const requestParamsTypeName = `${capitalize(requestName)}RequestParams`;
    const requestDataTypeName = request.types.data;
    const requestResponseTypeName = request.types.response ?? 'never';
    const requestErrorTypeName = request.types.error ?? 'never';

    const requestFolderPath = nodePath.dirname(
      `${plugin.config.generateOutput}/${requestFilePath}`
    );

    // import type { AxiosRequestParams, ... } from '@siberiacancode/apicraft';
    const importApicraftTypes = getApicraftTypeImport([
      'AxiosRequestParams',
      ...(!useRuntimeResponseType ? ['ApicraftAxiosResponse'] : [])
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
      output: '.',
      generateOutput: plugin.config.generateOutput,
      runtimeInstancePath: plugin.config.runtimeInstancePath
    });

    // type RequestParams = AxiosRequestParams<RequestData>;
    const requestParamsType = getRequestParamsType({
      instanceName: 'axios',
      requestInfo,
      requestDataTypeName,
      requestParamsTypeName
    });

    // Promise<ApicraftAxiosResponse<Response, Error>>
    const requestReturnType = getRequestReturnType({
      useRuntimeResponseType,
      instanceName: 'axios',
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
                getAxiosRequestParameterDeclaration({
                  requestInfo,
                  requestParamsTypeName
                })
              ],
              requestReturnType,
              ts.factory.createToken(ts.SyntaxKind.EqualsGreaterThanToken),
              // instance.request({ method, url, data, params })
              getAxiosRequestCallExpression({
                request,
                groupBy: plugin.config.groupBy
              })
            )
          )
        ],
        ts.NodeFlags.Const
      )
    );

    requestFile.add(importApicraftTypes);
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
