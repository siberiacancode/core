import type { VersionRange } from './types';

// Order matters: longest / most specific prefixes first so `>=` wins over `>`.
const operatorPrefixes = [
  'npm:',
  'catalog:',
  'workspace:',
  'file:',
  'link:',
  'portal:',
  'git+',
  'git:',
  'github:',
  'patch:',
  '>=',
  '<=',
  '^',
  '~',
  '>',
  '<',
  '='
] as const;

/**
 * Parse a raw semver range string into a {@link VersionRange}, keeping the
 * operator/prefix that the original lockparse threw away.
 *
 * Handles the common cases:
 *   `^1.2.0`     -> operator `^`,   version `1.2.0`
 *   `~2`         -> operator `~`,   version `2`
 *   `>=3 <4`     -> operator `>=`,  version `3 <4` (raw preserved)
 *   `1.2.3`      -> operator null,  version `1.2.3` (exact)
 *   `*` / ``     -> operator `*`,   version `*`
 *   `npm:foo@^1` -> operator `npm:`,version `foo@^1`
 */
export function parseRange(raw: string | null | undefined): VersionRange | null {
  if (raw === null || raw === undefined) {
    return null;
  }

  const trimmed = raw.trim();

  if (trimmed === '' || trimmed === '*' || trimmed === 'latest') {
    return {
      raw: trimmed,
      operator: '*',
      version: '*',
      exact: false
    };
  }

  for (const prefix of operatorPrefixes) {
    if (trimmed.startsWith(prefix)) {
      return {
        raw: trimmed,
        operator: prefix,
        version: trimmed.slice(prefix.length).trim(),
        exact: false
      };
    }
  }

  // No recognised operator => treat as an exact pin.
  return {
    raw: trimmed,
    operator: null,
    version: trimmed,
    exact: true
  };
}
