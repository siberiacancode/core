import nodePath from 'node:path';
import ts from 'typescript';

import type { FetchesPlugin } from '../types';

import {
  capitalize,
  getApicraftTypeImport,
  getImportInstance,
  getImportRuntimeResponseType,
  getImportTypes,
  getRequestParamsType,
  getRequestReturnType,
  hasRuntimeResponseType
} from '../../helpers';
import {
  addInstanceFile,
  getFetchesRequestCallExpression,
  getFetchesRequestParameterDeclaration
} from '../helpers';

export const standaloneHandler: (plugin: FetchesPlugin) => void = (plugin) => {
  if (!plugin.config.runtimeInstancePath) addInstanceFile(plugin);

  const requestsFilePath = nodePath.normalize('requests');
  const requestsFolderPath = nodePath.dirname(
    `${plugin.config.generateOutput}/${requestsFilePath}`
  );
  const requestsFile = plugin.createFile(requestsFilePath);

  const typeImportNames = new Set<string>();
  const typeStatements: ts.Statement[] = [];
  const requestStatements: ts.Statement[] = [];
  const useRuntimeResponseType =
    !!plugin.config.runtimeInstancePath &&
    hasRuntimeResponseType(plugin.config.runtimeInstancePath);

  plugin.requests.forEach((request) => {
    const requestName = request.requestName;
    const requestInfo = request.info;

    const requestDataTypeName = request.types.data;
    typeImportNames.add(requestDataTypeName);

    const requestResponseTypeName = request.types.response ?? 'never';
    if (requestInfo.hasSuccessResponse) typeImportNames.add(requestResponseTypeName);
    const requestErrorTypeName = request.types.error ?? 'never';
    if (requestInfo.hasErrorResponse) typeImportNames.add(requestErrorTypeName);

    const requestParamsTypeName = `${capitalize(requestName)}RequestParams`;
    typeStatements.push(
      getRequestParamsType({
        instanceName: 'fetches',
        requestInfo,
        requestDataTypeName,
        requestParamsTypeName
      })
    );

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
                  requestInfo,
                  requestParamsTypeName
                })
              ],
              requestReturnType,
              ts.factory.createToken(ts.SyntaxKind.EqualsGreaterThanToken),
              // instance.call(method, url, { body?, query?, ...config })
              getFetchesRequestCallExpression({
                request,
                groupBy: plugin.config.groupBy
              })
            )
          )
        ],
        ts.NodeFlags.Const
      )
    );

    requestStatements.push(requestFunction);
  });

  // import type { FetchesRequestParams, ... } from '@siberiacancode/apicraft';
  const importApicraftTypes = getApicraftTypeImport([
    'FetchesRequestParams',
    ...(!useRuntimeResponseType ? ['ApicraftFetchesResponse'] : [])
  ]);

  // import type { RequestData, RequestResponse, ... } from './types.gen';
  const importTypes = getImportTypes({
    typeNames: Array.from(typeImportNames),
    folderPath: requestsFolderPath,
    generateOutput: plugin.config.generateOutput
  });

  // import { instance } from "../../instance.gen";
  const importInstance = getImportInstance({
    folderPath: requestsFolderPath,
    output: '.',
    generateOutput: plugin.config.generateOutput,
    runtimeInstancePath: plugin.config.runtimeInstancePath
  });

  requestsFile.add(importApicraftTypes);
  requestsFile.add(importTypes);
  if (useRuntimeResponseType) {
    requestsFile.add(
      getImportRuntimeResponseType({
        folderPath: requestsFolderPath,
        runtimeInstancePath: plugin.config.runtimeInstancePath!
      })
    );
  }
  requestsFile.add(importInstance);
  typeStatements.forEach((statement) => requestsFile.add(statement));
  requestStatements.forEach((statement) => requestsFile.add(statement));
};
