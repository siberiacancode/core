import type { NormalizedNodeType, Oas3Visitor } from '@redocly/openapi-core';

import {
  detectSpec,
  getTypes,
  isRefWithSiblings,
  normalizeTypes,
  normalizeVisitors,
  parsePointer,
  Source,
  walkDocument
} from '@redocly/openapi-core';

import type { ApicraftOpenApiDocument, ApicraftOperationEntry } from '@/src/types';

import type { ApicraftFilters } from '../../schemas';

import { resolve } from '../serializeDocument';
import { createPatternMatcher } from './createPatternMatcher';

const SCHEMA_PREFIX = '#/components/schemas/';

export const collectSchemas = (
  document: ApicraftOpenApiDocument,
  operations: ApicraftOperationEntry[],
  schemaFilter: ApicraftFilters['schemas']
) => {
  const schemas = document.components?.schemas ?? {};
  if (schemaFilter === 'all' || !document.components?.schemas) return schemas;

  const specVersion = detectSpec(document);
  const types = normalizeTypes(getTypes(specVersion), { doNotResolveExamples: true });
  const usedSchemas = new Set<string>();
  const pending = new Map<unknown, NormalizedNodeType>();

  const includeSchema = (name: string) => {
    if (!Object.hasOwn(schemas, name)) return;
    usedSchemas.add(name);
    pending.set(schemas[name], types.Schema);
  };

  const visitor: Oas3Visitor = {
    ref(ref, { type }) {
      if (type.name === 'scalar' || type === types.SpecExtension) return;
      if (type === types.Schema && ref.$ref.startsWith(SCHEMA_PREFIX)) {
        const [name] = parsePointer(ref.$ref.slice(SCHEMA_PREFIX.length));
        includeSchema(name);
      } else {
        pending.set(resolve(document, ref), type);
      }

      // ✅ important:
      // In OpenAPI 3.1, fields next to a $ref can reference other schemas.
      // Walk those fields separately to keep their dependencies in the output.
      if (isRefWithSiblings(ref)) {
        const { $ref, ...siblings } = ref;
        pending.set(siblings, type);
      }
    },
    DiscriminatorMapping(mapping) {
      for (const target of Object.values(mapping)) includeSchema(target);
    }
  };

  if (Array.isArray(schemaFilter)) {
    const matches = createPatternMatcher(schemaFilter);
    for (const name of Object.keys(schemas)) if (matches(name)) includeSchema(name);
  }
  for (const { operation, parameters } of operations) {
    pending.set({ ...operation, parameters }, types.Operation);
  }

  const source = new Source('openapi.json', '');
  const normalizedVisitors = normalizeVisitors(
    [{ ruleId: 'apicraft/collect-schemas', severity: 'error', visitor }],
    types
  );

  // ✅ important:
  // The document is already bundled. Let the visitor enqueue local targets by identity
  // so aliases keep their names and recursive schemas are visited once.
  for (const [parsed, rootType] of pending) {
    walkDocument({
      document: { source, parsed },
      rootType,
      normalizedVisitors,
      resolvedRefMap: new Map(),
      ctx: { specVersion, problems: [], visitorsData: {} }
    });
  }

  return Object.fromEntries(Object.entries(schemas).filter(([name]) => usedSchemas.has(name)));
};
