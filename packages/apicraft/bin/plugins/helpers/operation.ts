import type { Oas3Operation, Oas3Parameter, Oas3Response } from '@redocly/openapi-core';

import type { OpenApiDocument, OperationEntry } from '../../engine/operations';

import { resolve } from '../../engine/operations';
import { getSchemaTypeName } from './getSchemaTypeName';

const PATH_PARAMETER = /\{([^}]+)\}/g;

export const getOperationName = ({ method, path, operation }: OperationEntry) =>
  getSchemaTypeName(
    operation.operationId || `${method} ${path.replace(PATH_PARAMETER, ' by $1 ')}`
  );

export const getContentSchema = (content?: Oas3Response['content']) =>
  content && (content['application/json'] ?? Object.values(content)[0])?.schema;

export const getParameterGroups = (parameters: Oas3Parameter[]) => {
  const groups = new Map<string, Oas3Parameter[]>();
  for (const parameter of parameters) {
    if (!parameter.in || parameter.in === 'cookie') continue;
    const name = parameter.in === 'header' ? 'headers' : parameter.in;
    const group = groups.get(name) ?? [];
    group.push(parameter);
    groups.set(name, group);
  }
  return groups;
};

export const getResponses = (document: OpenApiDocument, operation: Oas3Operation) => {
  const responses = new Map<string, Oas3Response>();
  const errors = new Map<string, Oas3Response>();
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

export const hasTypedResponse = (responses: Map<string, Oas3Response>) =>
  [...responses.values()].some((response) => getContentSchema(response.content) !== undefined);
