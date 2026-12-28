import type ts from 'typescript';

import nodePath from 'node:path';

import {
  capitalize,
  generateRequestName,
  getImportRequest,
  getImportTypes,
  getRequestErrorTypeName,
  getRequestInfo
} from '@/bin/plugins/_helpers';

import type { TanstackPlugin } from '../types';

import { DEFAULT_REQUEST_ERROR_TYPE_NAME } from '../constants';
import {
  getHookDataType,
  getMutationHook,
  getQueryHook,
  getSuspenseQueryHook,
  getTanstackImport,
  getTanstackTypeImport
} from '../helpers';

export const standaloneHandler: TanstackPlugin['Handler'] = ({ plugin }) => {
  const hooksFile = plugin.createFile({
    id: 'hooks',
    path: `${plugin.output}/hooks`
  });

  const hooks: ts.Statement[] = [];
  const requestErrorTypeNames: string[] = [];
  const requestImportNames: string[] = [];

  plugin.forEach('operation', (event) => {
    const request = event.operation;
    const requestName = generateRequestName(request, plugin.config.nameBy);
    const requestInfo = getRequestInfo(request);

    requestImportNames.push(requestName);

    const requestErrorTypeName = requestInfo.hasErrorResponse
      ? getRequestErrorTypeName(requestName)
      : undefined;
    if (requestErrorTypeName) requestErrorTypeNames.push(requestErrorTypeName);

    hooks.push(getHookDataType({ requestName, plugin }));
    hooks.push(
      ...getQueryHook({
        hookName: `use${capitalize(requestName)}Query`,
        optionsFunctionName: `${requestName}QueryOptions`,
        requestErrorTypeName,
        plugin,
        requestInfo,
        requestName
      })
    );
    hooks.push(
      ...getMutationHook({
        hookName: `use${capitalize(requestName)}Mutation`,
        requestErrorTypeName,
        plugin,
        requestName
      })
    );
    hooks.push(
      ...getSuspenseQueryHook({
        hookName: `use${capitalize(requestName)}SuspenseQuery`,
        optionsFunctionName: `${requestName}SuspenseQueryOptions`,
        requestErrorTypeName,
        plugin,
        requestInfo,
        requestName
      })
    );
  });

  const hooksFilePath = nodePath.normalize(`${plugin.output}/hooks`);
  const hooksFolderPath = nodePath.dirname(`${plugin.config.generateOutput}/${hooksFilePath}`);
  const requestFilePath = `${plugin.output}/requests`;
  const imports: ts.ImportDeclaration[] = [
    // import type { UseSuspenseQueryOptions, UseQueryOptions, UseMutationOptions, DefaultError } from '@tanstack/react-query';
    getTanstackTypeImport([
      'UseSuspenseQueryOptions',
      'UseQueryOptions',
      'UseMutationOptions',
      DEFAULT_REQUEST_ERROR_TYPE_NAME
    ]),
    // import { useQuery, useMutation, queryOptions, useSuspenseQuery } from '@tanstack/react-query';
    getTanstackImport(['useQuery', 'useMutation', 'queryOptions', 'useSuspenseQuery'])
  ];

  if (requestErrorTypeNames.length) {
    // import type { RequestName1RequestError, RequestName2RequestError } from './requests.gen';
    imports.push(
      getImportTypes({
        folderPath: hooksFolderPath,
        filePath: requestFilePath,
        generateOutput: plugin.config.generateOutput,
        typeNames: requestErrorTypeNames
      })
    );
  }

  // import { requestName1, requestName2 } from './requests.gen';
  imports.push(
    getImportRequest({
      folderPath: hooksFolderPath,
      generateOutput: plugin.config.generateOutput,
      requestFilePath,
      requestName: requestImportNames
    })
  );

  hooksFile.add(...imports);
  hooksFile.add(...hooks);
};
