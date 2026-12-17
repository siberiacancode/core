import type {
  Oas3_1Definition,
  Oas3Definition,
  Oas3Operation,
  Oas3Parameter,
  Referenced
} from '@redocly/openapi-core';

import { isRef, parsePointer } from '@redocly/openapi-core';

export type OpenApiDocument = Oas3_1Definition | Oas3Definition;

const METHODS = ['get', 'put', 'post', 'delete', 'patch', 'options', 'head', 'trace'] as const;

export interface OperationEntry {
  method: (typeof METHODS)[number];
  operation: Oas3Operation;
  parameters: Oas3Parameter[];
  path: string;
}

export const resolvePointer = (document: OpenApiDocument, ref: string): unknown => {
  let target: unknown = document;
  for (const key of parsePointer(ref.slice(2))) {
    if (!target || typeof target !== 'object' || !Object.hasOwn(target, key))
      throw new Error(`Unresolved reference: ${ref}`);
    target = Reflect.get(target, key);
  }
  return target;
};

export const resolve = <T>(document: OpenApiDocument, value: Referenced<T>): T => {
  const seen = new Set<string>();
  while (isRef(value)) {
    if (seen.has(value.$ref)) throw new Error(`Circular reference: ${value.$ref}`);
    seen.add(value.$ref);
    value = resolvePointer(document, value.$ref) as Referenced<T>;
  }
  return value;
};

export function* getOperations(document: OpenApiDocument): Generator<OperationEntry> {
  for (const [path, entry] of Object.entries(document.paths ?? {})) {
    if (!path.startsWith('/')) continue;
    const item = resolve(document, entry);
    for (const method of METHODS) {
      const operation = item[method];
      if (!operation) continue;

      // Operation parameters override path parameters with the same location and name.
      const parameters = new Map<string, Oas3Parameter>();
      for (const value of [...(item.parameters ?? []), ...(operation.parameters ?? [])]) {
        const parameter = resolve(document, value);
        parameters.set(`${parameter.in}:${parameter.name}`, parameter);
      }

      yield { method, path, operation, parameters: [...parameters.values()] };
    }
  }
}
