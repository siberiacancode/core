import type {
  NormalizedProblem,
  Oas3_1Definition,
  Oas3_1Schema,
  Oas3Definition
} from '@redocly/openapi-core';

import {
  BaseResolver,
  bundle,
  createConfig,
  getLineColLocation,
  lintDocument,
  makeDocumentFromString
} from '@redocly/openapi-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type InputSource =
  | string
  | Oas3_1Definition
  | Oas3Definition
  | Response
  | URL
  | { openapi: string; [key: string]: unknown };

const HTTP_URL = /^https?:\/\//i;
const OPENAPI_VERSION = /^3\.[01]\.\d+$/;

const checkProblems = (problems: NormalizedProblem[]) => {
  const errors = problems.filter((problem) => problem.severity === 'error');
  if (!errors.length) return;
  throw new Error(
    errors
      .map((problem) => {
        const location = getLineColLocation(problem.location[0]);
        return `${location.source.absoluteRef}:${location.start.line}:${location.start.col} [${problem.ruleId}] ${problem.message}`;
      })
      .join('\n')
  );
};

const preserveSchemaSiblings = (definition: Oas3_1Definition) => {
  // Redocly replaces a component with the external schema if their names match.
  for (const schema of Object.values(definition.components?.schemas ?? {})) {
    const ref = schema.$ref;
    if (!ref || ref.startsWith('#') || Object.keys(schema).length === 1) continue;
    const siblings = schema as Oas3_1Schema;
    siblings.allOf = [...(siblings.allOf ?? []), { $ref: ref }];
    delete siblings.$ref;
  }
};

export const loadOpenApi = async (
  source: InputSource,
  trackFile?: (file: string) => void
): Promise<Oas3_1Definition | Oas3Definition> => {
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
  // Register before reading, so creating a missing root or nested reference also retries.
  class InputResolver extends BaseResolver {
    override loadExternalRef(ref: string) {
      if (path.isAbsolute(ref)) trackFile?.(ref);
      else if (ref.startsWith('file:')) trackFile?.(fileURLToPath(ref));
      return super.loadExternalRef(ref);
    }
  }
  const resolver = new InputResolver(config.resolve);
  const fallbackPath = path.resolve('openapi.json');
  if ((typeof source === 'string' || source instanceof URL) && HTTP_URL.test(String(source))) {
    const url = new URL(source);
    try {
      source = await fetch(url);
    } catch (cause) {
      throw new Error(`${url.origin}${url.pathname}: OpenAPI request failed`, { cause });
    }
  }

  let document;
  if (source instanceof Response) {
    if (!source.ok) {
      const url = source.url ? new URL(source.url) : undefined;
      const label = url ? url.origin + url.pathname : 'Response';
      throw new Error(`${label}: OpenAPI request failed with HTTP ${source.status}`);
    }
    document = makeDocumentFromString(await source.clone().text(), source.url || fallbackPath);
  } else if (typeof source === 'string' || source instanceof URL) {
    const ref = source instanceof URL ? fileURLToPath(source) : source;
    document = await resolver.resolveDocument(null, ref, true);
  } else {
    document = makeDocumentFromString(JSON.stringify(source), fallbackPath);
  }

  if (document instanceof Error) throw document;
  const version = (document.parsed as { openapi?: string } | null)?.openapi;
  if (!version || !OPENAPI_VERSION.test(version)) {
    throw new Error(`${document.source.absoluteRef}#/openapi: Expected OpenAPI 3.0 or 3.1`);
  }

  try {
    checkProblems(await lintDocument({ document, config, externalRefResolver: resolver }));
    if (version.startsWith('3.1.')) preserveSchemaSiblings(document.parsed as Oas3_1Definition);

    const result = await bundle({
      doc: document,
      config,
      externalRefResolver: resolver,
      dereference: false
    });
    checkProblems(result.problems);
    return result.bundle.parsed as Oas3_1Definition | Oas3Definition;
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : String(cause);
    if (message.includes(document.source.absoluteRef)) throw cause;
    throw new Error(`${document.source.absoluteRef}: ${message}`, { cause });
  }
};

export const parseOpenApi = (source: InputSource) => loadOpenApi(source);
