import nodePath from 'node:path';

import type { PreparedRequest } from '../../../helpers/getRequestInfo';
import type { TanstackPlugin } from '../../types';

import { capitalize, getImportInstance, getImportRequest, getImportTypes } from '../../../helpers';
import {
  getHookDataType,
  getSuspenseQueryHook,
  getTanstackImport,
  getTanstackTypeImport
} from '../../helpers';

const DEFAULT_REQUEST_ERROR_TYPE_NAME = 'DefaultError';

interface GenerateSuspenseQueryHookParams {
  plugin: TanstackPlugin;
  request: PreparedRequest;
  requestFilePath: string;
}

export const generateSuspenseQueryHookFile = ({
  plugin,
  requestFilePath,
  request
}: GenerateSuspenseQueryHookParams) => {
  const { requestName, info: requestInfo } = request;
  const hookName = `use${capitalize(requestName)}SuspenseQuery`;
  const hookFilePath = `${nodePath.dirname(requestFilePath).replace('requests', 'hooks')}/${hookName}`;
  const hookFolderPath = nodePath.dirname(`${plugin.config.generateOutput}/${hookFilePath}`);
  const hookFile = plugin.createFile(hookFilePath);

  // import type { UseSuspenseQueryOptions, DefaultError } from '@tanstack/react-query';
  hookFile.add(
    getTanstackTypeImport([
      'UseSuspenseQueryOptions',
      ...(!requestInfo.hasErrorResponse ? [DEFAULT_REQUEST_ERROR_TYPE_NAME] : [])
    ])
  );

  // import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
  hookFile.add(getTanstackImport(['queryOptions', 'useSuspenseQuery']));

  let requestErrorTypeName = DEFAULT_REQUEST_ERROR_TYPE_NAME;
  if (requestInfo.hasErrorResponse) {
    requestErrorTypeName = request.types.error ?? 'never';
    // import type { RequestNameError } from 'generated/types.gen';
    hookFile.add(
      getImportTypes({
        folderPath: hookFolderPath,
        generateOutput: plugin.config.generateOutput,
        typeNames: [requestErrorTypeName]
      })
    );
  }

  if (plugin.config.groupBy === 'class') {
    // import { instance } from '../../instance.gen';
    hookFile.add(
      getImportInstance({
        output: '.',
        folderPath: hookFolderPath,
        generateOutput: plugin.config.generateOutput
      })
    );
  }
  if (plugin.config.groupBy === 'paths' || plugin.config.groupBy === 'tags') {
    // import type { requestName } from './requestName.gen';
    hookFile.add(
      getImportRequest({
        folderPath: hookFolderPath,
        requestFilePath,
        requestName,
        generateOutput: plugin.config.generateOutput
      })
    );
  }

  // type RequestNameHookData = Awaited<ReturnType<typeof requestName>>;
  hookFile.add(getHookDataType({ requestName, plugin }));

  // const requestNameSuspenseQueryKey = "requestNameSuspenseQueryKey";
  // const requestNameSuspenseQueryOptions = <TData = RequestNameHookData, TError = ...>(settings) => queryOptions({...})
  // const useRequestNameSuspenseQuery = <TData = RequestNameHookData, TError = ...>(...args) => useSuspenseQuery(...)
  getSuspenseQueryHook({
    hookName,
    optionsFunctionName: `${requestName}SuspenseQueryOptions`,
    plugin,
    requestErrorTypeName,
    requestInfo,
    requestName
  }).forEach((statement) => hookFile.add(statement));
};
