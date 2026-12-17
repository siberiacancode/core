import type { TanstackPlugin } from '../types';

import { getRequestFilePath } from '../../helpers';
import {
  generateMutationHookFile,
  generateQueryHookFile,
  generateSuspenseQueryHookFile
} from './helpers';

export const composedHandler: (plugin: TanstackPlugin) => void = (plugin) =>
  plugin.requests.forEach((request) => {
    const requestFilePath = getRequestFilePath({
      groupBy: plugin.config.groupBy,
      output: '.',
      request
    });

    const options = { plugin, requestFilePath, request };
    generateQueryHookFile(options);
    generateSuspenseQueryHookFile(options);
    generateMutationHookFile(options);
  });
