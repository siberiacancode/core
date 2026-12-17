import type { Oas3PathItem } from '@redocly/openapi-core';

import { isRef, parsePointer } from '@redocly/openapi-core';
import { isDeepStrictEqual } from 'node:util';

import type { ApicraftOption } from '../schemas';
import type { InputSource } from './loadOpenApi';
import type { OpenApiDocument } from './operations';

import { sourcesSchema } from '../schemas';
import { loadOpenApi } from './loadOpenApi';
import { getOperations, resolve, resolvePointer } from './operations';

const PATH_PARAMETER = /\{[^}]+\}/g;

const label = (source: InputSource, index: number) => {
  const label = `input[${index}]`;
  if (source instanceof Response) source = source.url;
  if (typeof source !== 'string' && !(source instanceof URL)) return label;
  if (!source) return label;
  const url = URL.parse(source);
  if (!url || url.origin === 'null') return `${label} ${source}`;
  return `${label} ${url.origin}${url.pathname}`;
};

// Shared paths can have different inherited parameters in each source. Resolve
// pointers to those parameters while their original source indices still exist.
const resolvePathParameters = (document: OpenApiDocument, shared: Set<string>) => {
  const visited = new Set<object>();
  const visit = (value: unknown): unknown => {
    if (!value || typeof value !== 'object' || visited.has(value)) return value;
    visited.add(value);
    if (isRef(value)) {
      const [section, path, group] = parsePointer(value.$ref.slice(2));
      if (section === 'paths' && shared.has(path) && group === 'parameters') {
        const { $ref, ...siblings } = value;
        const target = visit(resolvePointer(document, $ref));
        return typeof target === 'object' ? { ...target, ...siblings } : target;
      }
    }
    for (const [key, child] of Object.entries(value)) Reflect.set(value, key, visit(child));
    return value;
  };
  visit(document);
};

const merge = (inputs: { source: string; document: OpenApiDocument }[]): OpenApiDocument => {
  if (inputs.length === 1) return inputs[0].document;

  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const { document } of inputs) {
    for (const path of Object.keys(document.paths ?? {})) {
      if (seen.has(path)) shared.add(path);
      seen.add(path);
    }
  }

  const owners = new Map<string, string>();
  const register = (key: string, source: string) => {
    const previous = owners.get(key);
    if (previous) throw new Error(`Conflicting ${key} in ${previous} and ${source}`);
    owners.set(key, source);
  };

  const components: Record<string, Record<string, unknown>> = Object.create(null);
  const paths: Record<string, Oas3PathItem> = {};
  const servers = new Map<string, NonNullable<OpenApiDocument['servers']>[number]>();

  for (const { source, document } of inputs) {
    if (shared.size) resolvePathParameters(document, shared);
    for (const [kind, entries] of Object.entries(document.components ?? {})) {
      if (kind.startsWith('x-')) continue;
      const group = (components[kind] ??= Object.create(null));
      for (const [name, value] of Object.entries(entries)) {
        if (Object.hasOwn(group, name) && isDeepStrictEqual(group[name], value)) continue;
        register(`${kind === 'schemas' ? 'schema' : kind} ${name}`, source);
        group[name] = value;
      }
    }

    for (const [path, entry] of Object.entries(document.paths ?? {})) {
      if (!shared.has(path)) paths[path] = resolve(document, entry);
    }

    for (const { method, path, operation, parameters } of getOperations(document)) {
      register(`route ${method.toUpperCase()} ${path.replace(PATH_PARAMETER, '{}')}`, source);
      if (operation.operationId) register(`operationId ${operation.operationId}`, source);
      if (!shared.has(path)) continue;

      // Preserve operation-local indices and append only the inherited parameters.
      const own = operation.parameters ?? [];
      const inherited = parameters.filter(
        (parameter) => !own.some((value) => resolve(document, value) === parameter)
      );
      const item = (paths[path] ??= {});
      item[method] = inherited.length
        ? { ...operation, parameters: [...own, ...inherited] }
        : operation;
    }
    for (const server of document.servers ?? []) servers.set(server.url, server);
  }

  // A client can combine paths from both 3.0 and 3.1 documents.
  return {
    ...inputs[0].document,
    paths,
    components,
    servers: [...servers.values()]
  } as OpenApiDocument;
};

export const loadInputs = async (
  input: ApicraftOption['input'],
  trackFile?: (file: string) => void
) => {
  const documents = [];
  for (const item of Array.isArray(input) ? input : [input]) {
    const value = typeof item === 'function' ? sourcesSchema.parse(await item()) : item;
    for (const source of Array.isArray(value) ? value : [value]) {
      documents.push({
        source: label(source, documents.length),
        document: await loadOpenApi(source, trackFile)
      });
    }
  }
  return merge(documents);
};
