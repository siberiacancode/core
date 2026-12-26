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
  getMutationHook,
  getTanstackImport,
  getTanstackTypeImport
} from '../../helpers';

interface GenerateMutationHookFileParams {
  plugin: TanstackPlugin['Instance'];
  requestFilePath: string;
  requestInfo: GetRequestInfoResult;
  requestName: string;
}

export const generateMutationHookFile = ({
  plugin,
  requestFilePath,
  requestInfo,
  requestName
}: GenerateMutationHookFileParams) => {
  const hookName = `use${capitalize(requestName)}Mutation`;
  const hookFilePath = `${nodePath.dirname(requestFilePath).replace('requests', 'hooks')}/${hookName}`;
  const hookFolderPath = nodePath.dirname(`${plugin.config.generateOutput}/${hookFilePath}`);
  const hookFile = plugin.createFile({
    id: hookName,
    path: hookFilePath
  });

  // import type { UseMutationOptions, DefaultError } from '@tanstack/react-query';
  hookFile.add(getTanstackTypeImport(['UseMutationOptions', DEFAULT_REQUEST_ERROR_TYPE_NAME]));

  // import { useMutation } from '@tanstack/react-query';
  hookFile.add(getTanstackImport(['useMutation']));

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

  // const requestNameMutationKey = "requestNameMutationKey";
  // type RequestNameMutationVariables = Parameters<typeof requestName>[0];
  // const useRequestNameMutation = <TError = ..., TContext = unknown>(settings) => useMutation({...})
  hookFile.add(...getMutationHook({ hookName, plugin, requestErrorTypeName, requestName }));
};
