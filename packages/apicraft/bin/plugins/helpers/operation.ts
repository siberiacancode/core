import type {
  ApicraftOpenApiDocument,
  ApicraftOpenApiOperation,
  ApicraftOpenApiParameter,
  ApicraftOpenApiResponse,
  ApicraftOperationEntry
} from '@/src/types';

import { resolve } from '../../engine/serializeDocument';
import { getSchemaTypeName } from './getSchemaTypeName';

const PATH_PARAMETER = /\{([^}]+)\}/g;

export const getOperationName = ({ method, path, operation }: ApicraftOperationEntry) =>
  getSchemaTypeName(
    operation.operationId || `${method} ${path.replace(PATH_PARAMETER, ' by $1 ')}`
  );

export const getContentSchema = (content?: ApicraftOpenApiResponse['content']) =>
  content && (content['application/json'] ?? Object.values(content)[0])?.schema;

export const getParameterGroups = (parameters: ApicraftOpenApiParameter[]) => {
  const groups = new Map<string, ApicraftOpenApiParameter[]>();
  for (const parameter of parameters) {
    if (!parameter.in || parameter.in === 'cookie') continue;
    const name = parameter.in === 'header' ? 'headers' : parameter.in;
    const group = groups.get(name) ?? [];
    group.push(parameter);
    groups.set(name, group);
  }
  return groups;
};

export const getResponses = (
  document: ApicraftOpenApiDocument,
  operation: ApicraftOpenApiOperation
) => {
  const responses = new Map<string, ApicraftOpenApiResponse>();
  const errors = new Map<string, ApicraftOpenApiResponse>();
  for (const [status, value] of Object.entries(operation.responses ?? {})) {
    if (status.startsWith('2')) responses.set(status, resolve(document, value));
    if (status.startsWith('4') || status.startsWith('5'))
      errors.set(status, resolve(document, value));
  }
  if (operation.responses?.default) {
    const group = responses.size ? errors : responses;
    group.set('default', resolve(document, operation.responses.default));
  }
  return { responses, errors };
};

export const hasTypedResponse = (responses: Map<string, ApicraftOpenApiResponse>) =>
  [...responses.values()].some((response) => getContentSchema(response.content) !== undefined);
