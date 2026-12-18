import { isRef, parsePointer } from '@redocly/openapi-core';

import type { ApicraftOpenApiDocument } from '@/src/types';

import type { FilterRule, Filters } from '../schemas';
import type { OperationEntry } from './operations';

import { getOperations, resolvePointer } from './operations';

const PATTERNS = {
  statefulFlags: /[gy]/g,
  specialCharacters: /[.+?^${}()|[\]\\]/g,
  wildcard: /\*\*?/g
};

const compilePatterns = (patterns: Array<string | RegExp>) => {
  const matchers = patterns.map((pattern) => {
    if (pattern instanceof RegExp)
      return new RegExp(pattern.source, pattern.flags.replace(PATTERNS.statefulFlags, ''));
    const escaped = pattern.replace(PATTERNS.specialCharacters, '\\$&');
    return new RegExp(
      `^${escaped.replace(PATTERNS.wildcard, (wildcard) => (wildcard === '**' ? '.*' : '[^/]*'))}$`
    );
  });
  return (value: string) => matchers.some((matcher) => matcher.test(value));
};

const compileRule = (rule: FilterRule) => {
  const paths = rule.paths && compilePatterns(rule.paths);
  const tags = rule.tags && compilePatterns(rule.tags);
  const ids = rule.operationIds && compilePatterns(rule.operationIds);
  return ({ operation, path, method }: OperationEntry) =>
    (!paths || paths(path)) &&
    (!tags || operation.tags?.some(tags)) &&
    (!ids || (operation.operationId !== undefined && ids(operation.operationId))) &&
    (!rule.methods || rule.methods.some((value) => value.toLowerCase() === method)) &&
    (rule.deprecated === undefined || rule.deprecated === !!operation.deprecated);
};

const compileRules = (rules: FilterRule | FilterRule[]) => {
  const matches = (Array.isArray(rules) ? rules : [rules]).map(compileRule);
  return (entry: OperationEntry) => matches.some((match) => match(entry));
};

export const filterDocument = (document: ApicraftOpenApiDocument, filters?: Filters) => {
  const include = filters?.include && compileRules(filters.include);
  const exclude = filters?.exclude && compileRules(filters.exclude);
  const operations = [...getOperations(document)].filter(
    (entry) => (!include || include(entry)) && !exclude?.(entry)
  );
  const schemas = document.components?.schemas ?? {};
  if (filters?.schemas === 'all' || (!include && !exclude && !filters?.schemas))
    return { document, operations, schemas };

  const used = new Set<string>();
  const visited = new Set<object>();

  const collectRef = (ref: string) => {
    const [section, group, name] = parsePointer(ref.slice(2));
    if (section === 'components' && group === 'schemas') used.add(name);
    else collect(resolvePointer(document, ref));
  };

  const collect = (value: unknown) => {
    if (!value || typeof value !== 'object' || visited.has(value)) return;
    visited.add(value);
    if (isRef(value)) collectRef(value.$ref);
    if (
      'discriminator' in value &&
      value.discriminator &&
      typeof value.discriminator === 'object' &&
      'mapping' in value.discriminator
    ) {
      for (const target of Object.values(value.discriminator.mapping ?? {})) {
        if (typeof target !== 'string') continue;
        if (target.startsWith('#/')) collectRef(target);
        else if (Object.hasOwn(schemas, target)) used.add(target);
      }
    }
    for (const child of Object.values(value)) collect(child);
  };

  if (Array.isArray(filters?.schemas)) {
    const keep = compilePatterns(filters.schemas);
    for (const name of Object.keys(schemas)) if (keep(name)) used.add(name);
  }
  for (const { operation, parameters } of operations) {
    collect(parameters);
    collect(operation.requestBody);
    collect(operation.responses);
    collect(operation.callbacks);
  }
  // Iterating a Set visits new dependencies exactly once, including cyclic references.
  for (const name of used) collect(schemas[name]);
  const selected = Object.fromEntries(Object.entries(schemas).filter(([name]) => used.has(name)));
  return { document, operations, schemas: selected };
};
