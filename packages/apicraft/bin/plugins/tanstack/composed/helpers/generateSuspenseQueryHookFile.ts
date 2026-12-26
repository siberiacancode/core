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
  getSuspenseQueryHook,
  getTanstackImport,
  getTanstackTypeImport
} from '../../helpers';

interface GenerateSuspenseQueryHookParams {
  plugin: TanstackPlugin['Instance'];
  requestFilePath: string;
  requestInfo: GetRequestInfoResult;
  requestName: string;
}

export const generateSuspenseQueryHookFile = ({
  plugin,
  requestFilePath,
  requestInfo,
  requestName
}: GenerateSuspenseQueryHookParams) => {
  const hookName = `use${capitalize(requestName)}SuspenseQuery`;
  const hookFilePath = `${nodePath.dirname(requestFilePath).replace('requests', 'hooks')}/${hookName}`;
  const hookFolderPath = nodePath.dirname(`${plugin.config.generateOutput}/${hookFilePath}`);
  const hookFile = plugin.createFile({
    id: hookName,
    path: hookFilePath
  });

  // import type { UseSuspenseQueryOptions, DefaultError } from '@tanstack/react-query';
  hookFile.add(getTanstackTypeImport(['UseSuspenseQueryOptions', DEFAULT_REQUEST_ERROR_TYPE_NAME]));

  // import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
  hookFile.add(getTanstackImport(['queryOptions', 'useSuspenseQuery']));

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

  // const requestNameSuspenseQueryKey = "requestNameSuspenseQueryKey";
  // const requestNameSuspenseQueryOptions = <TData = RequestNameHookData, TError = ...>(settings) => queryOptions({...})
  // const useRequestNameSuspenseQuery = <TData = RequestNameHookData, TError = ...>(...args) => useSuspenseQuery(...)
  hookFile.add(
    ...getSuspenseQueryHook({
      hookName,
      optionsFunctionName: `${requestName}SuspenseQueryOptions`,
      plugin,
      requestErrorTypeName,
      requestInfo,
      requestName
    })
  );
};
