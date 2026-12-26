import nodePath from 'node:path';

import type { GetRequestInfoResult } from '@/bin/plugins/_helpers';

import {
  capitalize,
  getImportRequest,
  getImportTypes,
  getRequestErrorTypeName
} from '@/bin/plugins/_helpers';

import type { TanstackPlugin } from '../../types';

import { DEFAULT_REQUEST_ERROR_TYPE_NAME } from '../../constants';
import {
  getHookDataType,
  getQueryHook,
  getTanstackImport,
  getTanstackTypeImport
} from '../../helpers';

interface GenerateQueryHookParams {
  plugin: TanstackPlugin['Instance'];
  requestFilePath: string;
  requestInfo: GetRequestInfoResult;
  requestName: string;
}

export const generateQueryHookFile = ({
  plugin,
  requestFilePath,
  requestInfo,
  requestName
}: GenerateQueryHookParams) => {
  const hookName = `use${capitalize(requestName)}Query`;
  const hookFilePath = `${nodePath.dirname(requestFilePath).replace('requests', 'hooks')}/${hookName}`;
  const hookFolderPath = nodePath.dirname(`${plugin.config.generateOutput}/${hookFilePath}`);
  const hookFile = plugin.createFile({
    id: hookName,
    path: hookFilePath
  });

  // import type { UseQueryOptions, DefaultError } from '@tanstack/react-query';
  hookFile.add(getTanstackTypeImport(['UseQueryOptions', DEFAULT_REQUEST_ERROR_TYPE_NAME]));

  // import { queryOptions, useQuery } from '@tanstack/react-query';
  hookFile.add(getTanstackImport(['queryOptions', 'useQuery']));

  const requestErrorTypeName = requestInfo.hasErrorResponse
    ? getRequestErrorTypeName(requestName)
    : undefined;
  if (requestErrorTypeName) {
    // import type { RequestNameRequestError } from './requestName.gen';
    hookFile.add(
      getImportTypes({
        folderPath: hookFolderPath,
        filePath: requestFilePath,
        generateOutput: plugin.config.generateOutput,
        typeNames: [requestErrorTypeName]
      })
    );
  }

  // import { requestName } from './requestName.gen';
  hookFile.add(
    getImportRequest({
      folderPath: hookFolderPath,
      requestFilePath,
      requestName,
      generateOutput: plugin.config.generateOutput
    })
  );

  // type RequestNameHookData = Awaited<ReturnType<typeof requestName>>;
  hookFile.add(getHookDataType({ requestName, plugin }));

  // const requestNameQueryKey = "requestNameQueryKey";
  // const requestNameQueryOptions = <TData = RequestNameHookData, TError = ...>(settings) => queryOptions({...})
  // const useRequestNameQuery = <TData = RequestNameHookData, TError = ...>(...args) => useQuery(...)
  hookFile.add(
    ...getQueryHook({
      hookName,
      optionsFunctionName: `${requestName}QueryOptions`,
      plugin,
      requestErrorTypeName,
      requestInfo,
      requestName
    })
  );
};
