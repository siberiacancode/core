import type ts from 'typescript';

import nodePath from 'node:path';

import type { TanstackPlugin } from '../types';

import { capitalize, getImportRequest, getImportTypes } from '../../helpers';
import {
  getHookDataType,
  getMutationHook,
  getQueryHook,
  getSuspenseQueryHook,
  getTanstackImport,
  getTanstackTypeImport
} from '../helpers';

const DEFAULT_REQUEST_ERROR_TYPE_NAME = 'DefaultError';

export const standaloneHandler: (plugin: TanstackPlugin) => void = (plugin) => {
  const hooksFile = plugin.createFile('hooks');

  const hooks: ts.Statement[] = [];
  const requestErrorTypeNames: string[] = [];
  const requestImportNames: string[] = [];
  let hasDefaultError = false;

  plugin.requests.forEach((request) => {
    const requestName = request.requestName;
    const requestInfo = request.info;

    requestImportNames.push(requestName);

    let requestErrorTypeName = DEFAULT_REQUEST_ERROR_TYPE_NAME;
    if (requestInfo.hasErrorResponse) {
      requestErrorTypeName = request.types.error ?? 'never';
      requestErrorTypeNames.push(requestErrorTypeName);
    } else {
      hasDefaultError = true;
    }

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

  const hooksFilePath = nodePath.normalize('hooks');
  const hooksFolderPath = nodePath.dirname(`${plugin.config.generateOutput}/${hooksFilePath}`);
  const imports: ts.ImportDeclaration[] = [
    // import type { UseSuspenseQueryOptions, UseQueryOptions, UseMutationOptions, DefaultError } from '@tanstack/react-query';
    getTanstackTypeImport([
      'UseSuspenseQueryOptions',
      'UseQueryOptions',
      'UseMutationOptions',
      ...(hasDefaultError ? [DEFAULT_REQUEST_ERROR_TYPE_NAME] : [])
    ]),
    // import { useQuery, useMutation, queryOptions, useSuspenseQuery } from '@tanstack/react-query';
    getTanstackImport(['useQuery', 'useMutation', 'queryOptions', 'useSuspenseQuery']),
    // import type { Type } from 'generated/types.gen';
    ...(requestErrorTypeNames.length
      ? [
          getImportTypes({
            folderPath: hooksFolderPath,
            generateOutput: plugin.config.generateOutput,
            typeNames: requestErrorTypeNames
          })
        ]
      : []),
    // import type { requestName1, requestName2 } from './requests.gen';
    getImportRequest({
      folderPath: plugin.config.generateOutput,
      generateOutput: plugin.config.generateOutput,
      requestFilePath: 'requests',
      requestName: requestImportNames
    })
  ];

  imports.forEach((statement) => hooksFile.add(statement));
  hooks.forEach((statement) => hooksFile.add(statement));
};
