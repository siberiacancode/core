import type { ApicraftOperationEntry } from '@/src/types';

import type { ApicraftFilterRule, ApicraftFilters } from '../../schemas';

import { createPatternMatcher } from './createPatternMatcher';

const compileRule = (rule: ApicraftFilterRule, location: string) => {
  const paths = rule.paths && createPatternMatcher(rule.paths, 'path');
  const tags = rule.tags && createPatternMatcher(rule.tags);
  const ids = rule.operationIds && createPatternMatcher(rule.operationIds);
  const methods = rule.methods?.map((method) => method.toLowerCase());

  return (entry: ApicraftOperationEntry) => {
    const { method, operation, path } = entry;
    if (methods && !methods.includes(method)) return false;
    if (paths && !paths(path)) return false;
    if (tags && !operation.tags?.some(tags)) return false;
    if (ids && (operation.operationId === undefined || !ids(operation.operationId))) return false;
    if (typeof rule.deprecated === 'boolean' && rule.deprecated !== !!operation.deprecated)
      return false;
    if (!rule.match) return true;

    const result = rule.match(entry);
    if (typeof result !== 'boolean') {
      throw new TypeError(
        `apicraft: ${location}.match must return true or false synchronously for ${method.toUpperCase()} ${path}.`
      );
    }
    return result;
  };
};

export const createOperationMatcher = (
  filters: ApicraftFilters | undefined,
  group: 'exclude' | 'include'
) => {
  const rules = filters?.[group];
  if (!rules) return;
  if (!Array.isArray(rules)) return compileRule(rules, `filters.${group}`);

  const matchers = rules.map((rule, index) => compileRule(rule, `filters.${group}[${index}]`));
  return (entry: ApicraftOperationEntry) => matchers.some((match) => match(entry));
};
