import type { Catalogs, DependencyType, ParsedDependency, VersionRange } from '../../types';

import { parseRange } from '../../range';
import { SPACE_PATTERN, YAML_PAIR_PATTERN } from '../constants';

export const depId = (dep: ParsedDependency) => `${dep.name}@${dep.version}`;

export const createNode = (name = '', version = '') =>
  ({
    name,
    version,
    dependencies: [],
    devDependencies: [],
    peerDependencies: [],
    optionalDependencies: [],
    requires: []
  }) as ParsedDependency;

export const getCatalogRange = (catalogs: Catalogs | undefined, name: string, range: string) => {
  if (!catalogs || !range.startsWith('catalog:')) return;

  const catalog = catalogs[range.slice('catalog:'.length) || 'default'];
  if (catalog && Object.hasOwn(catalog, name)) return catalog[name];
};

export const resolveRange = (range: VersionRange, name: string, requested: string) => {
  const target = `npm:${name}`;

  if (requested === target) range.resolved = '*';
  else if (requested.startsWith(`${target}@`)) range.resolved = requested.slice(target.length + 1);
  else if (requested !== range.raw) range.resolved = requested;
};

export const linkDependency = (
  from: ParsedDependency,
  to: ParsedDependency,
  type: DependencyType,
  range: string | VersionRange | null,
  name = to.name,
  catalogRange?: string
) => {
  const parsedRange = typeof range === 'string' || range === null ? parseRange(range) : range;

  if (typeof range === 'string' && parsedRange && (catalogRange || parsedRange.operator === 'npm:'))
    resolveRange(parsedRange, to.name, catalogRange ?? parsedRange.raw);

  from[type].push(to);
  from.requires.push({
    ...(name !== to.name && { alias: name }),
    from,
    node: to,
    type,
    range: parsedRange
  });
};

export function* createLineReader(input: string) {
  let newLineIndex = input.indexOf('\n');
  let lastIndex = 0;

  while (newLineIndex !== -1) {
    const line = input.slice(lastIndex, newLineIndex).trimEnd();
    lastIndex = newLineIndex + 1;
    newLineIndex = input.indexOf('\n', lastIndex);
    yield line;
  }
  if (lastIndex < input.length) yield input.slice(lastIndex).trimEnd();
}

export const adjustPath = (
  indentSize: number,
  lastIndent: number,
  lastKey: string | null,
  path: string[]
) => {
  if (indentSize > lastIndent) {
    if (lastKey !== null) {
      path.push(lastKey);
    }
  } else if (indentSize < lastIndent) {
    const indentDiff = (lastIndent - indentSize) / 2;
    path.splice(Math.max(path.length - indentDiff, 0), indentDiff);
  }
};

export function* createYamlPairReader(input: string) {
  const lineReader = createLineReader(input);
  let lastIndent = 0;
  const path: string[] = [];
  let lastKey: string | null = null;

  for (const line of lineReader) {
    if (line === '') {
      continue;
    }

    const pairMatch = line.match(YAML_PAIR_PATTERN);

    if (pairMatch && pairMatch.groups) {
      const {
        indent,
        key: unquotedKey,
        value: unquotedValue,
        quotedKey,
        quotedValue
      } = pairMatch.groups;
      const key = quotedKey ?? unquotedKey;
      const value = quotedValue ?? unquotedValue;
      const indentSize = indent.length;
      adjustPath(indentSize, lastIndent, lastKey, path);
      yield {
        indent: indent.length,
        key,
        value: value ?? null,
        path
      };
      lastKey = key;
      lastIndent = indentSize;
    } else {
      const spaceMatch = line.match(SPACE_PATTERN);
      if (spaceMatch && spaceMatch.groups) {
        const { spaces } = spaceMatch.groups;
        const indentSize = spaces.length;
        adjustPath(indentSize, lastIndent, lastKey, path);
        lastIndent = indentSize;
      }
    }
  }
}
