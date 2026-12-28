import nodePath from 'node:path';
import ts from 'typescript';

import {
  capitalize,
  generateRequestName,
  getApicraftImport,
  getImportInstance,
  getImportTypes,
  getRequestErrorType,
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

export const standaloneHandler: OFetchPlugin['Handler'] = ({ plugin }) => {
  addInstanceFile(plugin);

  const requestsFilePath = nodePath.normalize(`${plugin.output}/requests`);
  const requestsFolderPath = nodePath.dirname(
    `${plugin.config.generateOutput}/${requestsFilePath}`
  );
  const requestsFile = plugin.createFile({
    id: 'requests',
    path: requestsFilePath
  });

  const serializers = new Set<string>();
  const typeImportNames = new Set<string>();
  const typeStatements: ts.Statement[] = [];
  const errorStatements: ts.Statement[] = [];
  const requestStatements: ts.Statement[] = [];

  plugin.forEach('operation', (event) => {
    const request = event.operation;
    const requestName = generateRequestName(request, plugin.config.nameBy);
    const requestInfo = getRequestInfo(request);
    if (requestInfo.bodySerializer) serializers.add(requestInfo.bodySerializer);

    const requestDataTypeName = `${capitalize(request.id)}Data`;
    typeImportNames.add(requestDataTypeName);

    const { requestResponseTypeName, requestErrorTypeName } = requestInfo;
    if (requestInfo.hasSuccessResponse) typeImportNames.add(requestResponseTypeName);
    if (requestInfo.hasErrorResponse) typeImportNames.add(requestErrorTypeName);

    const requestParamsTypeName = `${capitalize(requestName)}RequestParams`;
    typeStatements.push(
      getRequestParamsType({
        instanceName: plugin.name,
        requestInfo,
        requestDataTypeName,
        requestParamsTypeName
      })
    );

    if (requestInfo.hasErrorResponse) {
      errorStatements.push(getRequestErrorType(requestName, requestErrorTypeName));
    }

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

    requestStatements.push(requestFunction);
  });

  // import type { OfetchRequestParams, ... } from '@siberiacancode/apicraft';
  // import type { ApicraftResponse, ApicraftError } from './instance.gen';
  const importApicraftTypes = getRequestTypeImports({
    plugin,
    folderPath: requestsFolderPath,
    hasErrors: !!errorStatements.length
  });

  // import type { RequestData, RequestResponses, RequestErrors, ... } from './types.gen';
  const importTypes = getImportTypes({
    typeNames: [...typeImportNames],
    folderPath: requestsFolderPath,
    generateOutput: plugin.config.generateOutput
  });

  // import { instance } from "../../instance.gen";
  const importInstance = getImportInstance({
    folderPath: requestsFolderPath,
    output: plugin.output,
    generateOutput: plugin.config.generateOutput
  });

  requestsFile.add(...importApicraftTypes);
  if (serializers.size) requestsFile.add(getApicraftImport([...serializers]));
  requestsFile.add(importTypes);
  requestsFile.add(importInstance);
  requestsFile.add(...typeStatements);
  requestsFile.add(...errorStatements);
  requestsFile.add(...requestStatements);
};
