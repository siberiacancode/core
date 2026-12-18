import { parsePointer } from '@redocly/openapi-core';

import type { ApicraftOpenApiDocument, ApicraftOpenApiSchema } from '@/src/types';

import { resolve } from '../../engine/serializeDocument';

export type Direction = 'request' | 'response';

// ✅ important:
// Follow one reference at a time so OpenAPI 3.1 keywords next to intermediate $refs are preserved.
export const resolveSchemaRef = (document: ApicraftOpenApiDocument, ref: string) =>
  resolve<ApicraftOpenApiSchema>(document, { $ref: ref }, { recursive: false });

export const getReferencedModel = (ref: string) => {
  const [section, group, name, nested] = parsePointer(ref.slice(2));
  if (section === 'components' && group === 'schemas' && !nested) return name;
};

export const getPropertyAccess = (
  document: ApicraftOpenApiDocument,
  schema: ApicraftOpenApiSchema
) => {
  let { readOnly, writeOnly } = schema;
  const seen = new Set<string>();
  while (schema.$ref && !seen.has(schema.$ref)) {
    seen.add(schema.$ref);
    schema = resolveSchemaRef(document, schema.$ref);
    readOnly ??= schema.readOnly;
    writeOnly ??= schema.writeOnly;
  }
  return { readOnly, writeOnly };
};

export const getProperties = (
  document: ApicraftOpenApiDocument,
  schema: ApicraftOpenApiSchema,
  direction: Direction
) =>
  Object.entries(schema.properties ?? {}).flatMap(([key, property]) => {
    const { readOnly, writeOnly } = getPropertyAccess(document, property);
    if (direction === 'request' ? readOnly : writeOnly) return [];
    return [{ key, property, readOnly }];
  });

// Propagate direction-specific fields through reverse references, including cycles.
export const getWritableModels = (
  document: ApicraftOpenApiDocument,
  schemas: Record<string, ApicraftOpenApiSchema>
) => {
  const parents = new Map<string, Set<string>>();
  const affected = new Set<string>();

  for (const [name, schema] of Object.entries(schemas)) {
    const seen = new Set<ApicraftOpenApiSchema>();
    const visit = (value?: boolean | ApicraftOpenApiSchema) => {
      if (!value || typeof value !== 'object' || seen.has(value)) return;
      seen.add(value);
      if (value.$ref) {
        const child = getReferencedModel(value.$ref);
        if (child) {
          const references = parents.get(child) ?? new Set<string>();
          references.add(name);
          parents.set(child, references);
        } else visit(resolveSchemaRef(document, value.$ref));
      }
      for (const property of Object.values(value.properties ?? {})) {
        const access = getPropertyAccess(document, property);
        if (access.readOnly || access.writeOnly) affected.add(name);
        visit(property);
      }
      visit(value.items);
      visit(value.additionalProperties);
      for (const group of [value.oneOf, value.anyOf, value.allOf]) group?.forEach(visit);
    };
    visit(schema);
  }

  for (const name of affected) {
    for (const parent of parents.get(name) ?? []) affected.add(parent);
  }
  return affected;
};
