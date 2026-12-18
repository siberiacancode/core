import { isRef, parsePointer } from '@redocly/openapi-core';

import type {
  ApicraftOpenApiDocument,
  ApicraftOpenApiParameter,
  ApicraftOpenApiPathItem,
  ApicraftOpenApiReferenced,
  ApicraftOperationEntry
} from '@/src/types';

import { HTTP_METHODS } from '@/src/types';

export const resolve = <Value>(
  document: ApicraftOpenApiDocument,
  value: ApicraftOpenApiReferenced<Value>,
  options?: { recursive?: boolean }
): Value => {
  if (!isRef(value)) return value;

  const seen = new Set<string>();
  do {
    const { $ref } = value;
    if (seen.has($ref)) throw new Error(`Circular reference: ${$ref}`);
    seen.add($ref);

    let target: unknown = document;
    for (const key of parsePointer($ref.slice(2))) {
      if (!target || typeof target !== 'object' || !Object.hasOwn(target, key)) {
        throw new Error(`Unresolved reference: ${$ref}`);
      }
      target = Reflect.get(target, key);
    }
    if (options?.recursive === false) return target as Value;
    value = target as ApicraftOpenApiReferenced<Value>;
  } while (isRef(value));

  return value;
};

export const serializeDocument = (document: ApicraftOpenApiDocument) => {
  const operations: ApicraftOperationEntry[] = [];
  const resolveParameter = (value: ApicraftOpenApiReferenced<ApicraftOpenApiParameter>) => {
    const parameter = resolve(document, value);
    return [`${parameter.in}:${parameter.name}`, parameter] as const;
  };

  for (const [path, entry] of Object.entries(document.paths ?? {})) {
    if (!path.startsWith('/')) continue;

    const item = resolve<ApicraftOpenApiPathItem>(document, entry);
    const pathParameters = (item.parameters ?? []).map(resolveParameter);

    for (const method of HTTP_METHODS) {
      const operation = item[method];
      if (!operation) continue;

      const operationParameters = (operation.parameters ?? []).map(resolveParameter);
      const parameters = new Map([...pathParameters, ...operationParameters]);

      operations.push({ method, path, operation, parameters: [...parameters.values()] });
    }
  }

  return operations;
};
