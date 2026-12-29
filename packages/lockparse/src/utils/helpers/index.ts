import type { DependencyType, ParsedDependency, VersionRange } from '../../types';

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

export const linkDependency = (
  from: ParsedDependency,
  to: ParsedDependency,
  type: DependencyType,
  range: string | VersionRange | null
) => {
  from[type].push(to);
  from.requires.push({
    from,
    node: to,
    type,
    range: typeof range === 'string' || range === null ? parseRange(range) : range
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
