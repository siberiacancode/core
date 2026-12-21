import {
  BaseResolver,
  bundle,
  createConfig,
  getLineColLocation,
  lintDocument,
  makeDocumentFromString
} from '@redocly/openapi-core';
import fetches from '@siberiacancode/fetches';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import type { ApicraftOpenApi31Schema, ApicraftOpenApiDocument } from '@/src/types';

import type { ApicraftInputSource } from '../schemas';

const HTTP_URL = /^https?:\/\//i;
const OPENAPI_VERSION = /^3\.[01]\.\d+$/;

// ✅ important:
// OpenAPI 3.1 allows schema keywords alongside $ref. When a component named
// User references ./User.yaml, Redocly can overwrite User during bundling
// and drop local keywords like readOnly or minLength. Moving $ref into allOf
// keeps those keywords on User while still applying the external schema.
const preserveSchemaSiblings = (definition: ApicraftOpenApiDocument) => {
  if (!definition.openapi.startsWith('3.1.')) return;
  for (const schema of Object.values(definition.components?.schemas ?? {})) {
    const ref = schema.$ref;
    if (!ref || ref.startsWith('#') || Object.keys(schema).length === 1) continue;
    const siblings = schema as ApicraftOpenApi31Schema;
    siblings.allOf = [...(siblings.allOf ?? []), { $ref: ref }];
    delete siblings.$ref;
  }
};

export const loadOpenApi = async (
  source: ApicraftInputSource
): Promise<ApicraftOpenApiDocument> => {
  const config = await createConfig({
    rules: {
      struct: 'error',
      'no-unresolved-refs': 'error',
      'operation-operationId-unique': 'error',
      'operation-parameters-unique': 'error',
      'path-parameters-defined': 'error',
      'spec-no-invalid-parameter-combinations': 'error'
    }
  });
  const resolver = new BaseResolver(config.resolve);

  const isOpenApiJson = typeof source === 'object' && source !== null && 'openapi' in source;
  const isOpenApiUrl =
    (typeof source === 'string' || source instanceof URL) && HTTP_URL.test(String(source));
  const isOpenApiFile =
    (typeof source === 'string' && !isOpenApiUrl) ||
    (source instanceof URL && source.protocol === 'file:');

  let document;
  if (isOpenApiJson) {
    document = makeDocumentFromString<ApicraftOpenApiDocument>(
      JSON.stringify(source),
      path.resolve('openapi.json')
    );
  }

  if (isOpenApiUrl) {
    const url = new URL(source);
    let response;
    try {
      response = await fetches.get<string>(url.href, { parse: 'text' });
    } catch (error) {
      throw new Error(`apicraft: Failed to fetch data from ${url.origin}${url.pathname}`, {
        cause: error
      });
    }

    const resolvedUrl = new URL(response.url || url.href);
    document = makeDocumentFromString<ApicraftOpenApiDocument>(
      response.data ?? '',
      resolvedUrl.origin + resolvedUrl.pathname
    );
  }

  if (isOpenApiFile) {
    const filePath = source instanceof URL ? fileURLToPath(source) : source;
    document = await resolver.resolveDocument<ApicraftOpenApiDocument>(null, filePath, true);
    if (document instanceof Error) throw document;
  }

  if (!document?.parsed) {
    throw new Error('apicraft: Invalid source. Expected an OpenAPI object, a file path, or a URL.');
  }

  const version = document.parsed.openapi;
  if (!OPENAPI_VERSION.test(version)) {
    throw new Error(
      `apicraft: ${document.source.absoluteRef}#/openapi: Expected OpenAPI 3.0 or 3.1`
    );
  }

  let errors;
  try {
    const problems = await lintDocument({
      document,
      config,
      externalRefResolver: resolver
    });
    errors = problems.filter((problem) => problem.severity === 'error');

    if (!errors.length) {
      preserveSchemaSiblings(document.parsed);
      const result = await bundle({
        doc: document,
        config,
        externalRefResolver: resolver,
        dereference: false
      });
      errors = result.problems.filter((problem) => problem.severity === 'error');
      if (!errors.length) return result.bundle.parsed as ApicraftOpenApiDocument;
    }
  } catch (error) {
    throw new Error(`apicraft: Failed to process ${document.source.absoluteRef}`, { cause: error });
  }

  const messages = errors.map((problem) => {
    const { source, start } = getLineColLocation(problem.location[0]);
    return `${source.absoluteRef}:${start.line}:${start.col} [${problem.ruleId}] ${problem.message}`;
  });
  throw new Error(`apicraft: ${messages.join('\n')}`);
};
