import type { Oas3_1Schema, Oas3Schema } from '@redocly/openapi-core';

import { parsePointer } from '@redocly/openapi-core';

import type { OpenApiDocument } from '../../engine/operations';

import { resolvePointer } from '../../engine/operations';

export type OpenApiSchema = Oas3_1Schema | Oas3Schema;
export type Direction = 'request' | 'response';

export const getReferencedModel = (ref: string) => {
  const [section, group, name, nested] = parsePointer(ref.slice(2));
  if (section === 'components' && group === 'schemas' && !nested) return name;
};

export const getPropertyAccess = (document: OpenApiDocument, schema: OpenApiSchema) => {
  let { readOnly, writeOnly } = schema;
  const seen = new Set<string>();
  while (schema.$ref && !seen.has(schema.$ref)) {
    seen.add(schema.$ref);
    schema = resolvePointer(document, schema.$ref) as OpenApiSchema;
    readOnly ??= schema.readOnly;
    writeOnly ??= schema.writeOnly;
  }
  return { readOnly, writeOnly };
};

export const getProperties = (
  document: OpenApiDocument,
  schema: OpenApiSchema,
  direction: Direction
) =>
  Object.entries(schema.properties ?? {}).flatMap(([key, property]) => {
    const { readOnly, writeOnly } = getPropertyAccess(document, property);
    if (direction === 'request' ? readOnly : writeOnly) return [];
    return [{ key, property, readOnly }];
  });

// Propagate direction-specific fields through reverse references, including cycles.
export const getWritableModels = (
  document: OpenApiDocument,
  schemas: Record<string, OpenApiSchema>
) => {
  const parents = new Map<string, Set<string>>();
  const affected = new Set<string>();

  for (const [name, schema] of Object.entries(schemas)) {
    const seen = new Set<OpenApiSchema>();
    const visit = (value?: boolean | OpenApiSchema) => {
      if (!value || typeof value !== 'object' || seen.has(value)) return;
      seen.add(value);
      if (value.$ref) {
        const child = getReferencedModel(value.$ref);
        if (child) {
          const references = parents.get(child) ?? new Set<string>();
          references.add(name);
          parents.set(child, references);
        } else visit(resolvePointer(document, value.$ref) as OpenApiSchema);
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
