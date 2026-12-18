import { isRef, parsePointer } from '@redocly/openapi-core';

import type {
  ApicraftOpenApiDocument,
  ApicraftOpenApiOperation,
  ApicraftOpenApiParameter,
  ApicraftOpenApiReferenced
} from '@/src/types';

const METHODS = ['get', 'put', 'post', 'delete', 'patch', 'options', 'head', 'trace'] as const;

export interface OperationEntry {
  method: (typeof METHODS)[number];
  operation: ApicraftOpenApiOperation;
  parameters: ApicraftOpenApiParameter[];
  path: string;
}

export const resolvePointer = (document: ApicraftOpenApiDocument, ref: string): unknown => {
  let target: unknown = document;
  for (const key of parsePointer(ref.slice(2))) {
    if (!target || typeof target !== 'object' || !Object.hasOwn(target, key))
      throw new Error(`Unresolved reference: ${ref}`);
    target = Reflect.get(target, key);
  }
  return target;
};

export const resolve = <T>(
  document: ApicraftOpenApiDocument,
  value: ApicraftOpenApiReferenced<T>
): T => {
  const seen = new Set<string>();
  while (isRef(value)) {
    if (seen.has(value.$ref)) throw new Error(`Circular reference: ${value.$ref}`);
    seen.add(value.$ref);
    value = resolvePointer(document, value.$ref) as ApicraftOpenApiReferenced<T>;
  }
  return value;
};

export function* getOperations(document: ApicraftOpenApiDocument): Generator<OperationEntry> {
  for (const [path, entry] of Object.entries(document.paths ?? {})) {
    if (!path.startsWith('/')) continue;
    const item = resolve(document, entry);
    for (const method of METHODS) {
      const operation = item[method];
      if (!operation) continue;

      // Operation parameters override path parameters with the same location and name.
      const parameters = new Map<string, ApicraftOpenApiParameter>();
      for (const value of [...(item.parameters ?? []), ...(operation.parameters ?? [])]) {
        const parameter = resolve(document, value);
        parameters.set(`${parameter.in}:${parameter.name}`, parameter);
      }

      yield { method, path, operation, parameters: [...parameters.values()] };
    }
  }
}
