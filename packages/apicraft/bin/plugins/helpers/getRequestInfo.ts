import type { PluginContext } from '../../engine/types';
import type { RuntimeOptions } from '../../schemas';

import { resolve } from '../../engine/operations';
import { createTypeNames } from './createTypeNames';
import { getParameterGroups } from './operation';
import { generateRequestName } from './requestName';

const TRAILING_SLASH = /\/$/;

export const getRequests = (plugin: PluginContext<RuntimeOptions>) => {
  const { config, document, operations } = plugin;
  const names = createTypeNames(plugin);
  const prefix = config.baseUrl?.replace(TRAILING_SLASH, '');
  return operations.map((entry) => {
    const { operation, parameters } = entry;
    const path =
      prefix && (entry.path === prefix || entry.path.startsWith(`${prefix}/`))
        ? entry.path.slice(prefix.length) || '/'
        : entry.path;
    const types = names.operations.get(entry)!;
    const body = operation.requestBody && resolve(document, operation.requestBody);
    const groups = getParameterGroups(parameters);
    return {
      ...entry,
      path,
      requestName: generateRequestName({ ...entry, path }, config.nameBy),
      types,
      info: {
        hasPathParam: groups.has('path'),
        hasQueryParam: groups.has('query'),
        hasHeaderParam: groups.has('headers'),
        hasBody: !!body,
        hasRequiredParam:
          !!body?.required ||
          parameters.some((parameter) => parameter.in !== 'cookie' && parameter.required),
        hasSuccessResponse: !!types.response,
        hasErrorResponse: !!types.error
      }
    };
  });
};

export type PreparedRequest = ReturnType<typeof getRequests>[number];
export type GetRequestInfoResult = PreparedRequest['info'];
