const wildcardSource = (pattern: string) =>
  pattern
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*?/g, (wildcard) => (wildcard === '**' ? '.*' : '[^/]*'));

const generatePathRegex = (path: string) => {
  const segments = path.split('/').map((segment) => {
    if (segment === '*' || segment.startsWith(':')) return '[^/]+';
    if (segment === '**') return '.*';
    return wildcardSource(segment);
  });
  return new RegExp(`^${segments.join('/')}$`);
};

export const createPatternMatcher = (
  patterns: Array<string | RegExp>,
  kind: 'name' | 'path' = 'name'
) => {
  const matchers = patterns.map((pattern) => {
    if (pattern instanceof RegExp) return (value: string) => new RegExp(pattern).test(value);

    const regex =
      kind === 'path' ? generatePathRegex(pattern) : new RegExp(`^${wildcardSource(pattern)}$`);
    return (value: string) => regex.test(value);
  });

  return (value: string) => matchers.some((match) => match(value));
};
