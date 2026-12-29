import type { DependencyType, PackageJson, ParsedDependency, ParsedLockFile } from '../types';

import { DEPENDENCY_TYPES } from '../utils/constants';
import {
  createLineReader,
  createNode,
  createYamlPairReader,
  linkDependency
} from '../utils/helpers';

const INDENT_PATTERN = /^( *)/;
// A berry block header is a list of descriptors: `name@<protocol>:<selector>`.
// Besides `npm:` these can be `workspace:`, `file:`, `link:`, `portal:`,
// `patch:`, `git+ssh:` ... — all of them are real packages.
const DESCRIPTOR_PATTERN = /@[a-z+]+:/;
const QUOTE_PATTERN = /^['"]|['"]$/g;

const isDependencyType = (value: string): value is DependencyType =>
  DEPENDENCY_TYPES.includes(value as DependencyType);

/**
 * A block header may list several ranges for one package
 * (`punycode@^2.1.0, punycode@^2.1.1:`). If more than one of those ranges was
 * already referenced as a forward declaration, we end up with several
 * placeholder nodes for what is a single package. Only one of them can become
 * the real node, so the others are recorded here as aliases and their inbound
 * references are rewritten once parsing is done.
 */
const mergeAliases = (
  packageMap: Record<string, ParsedDependency>,
  aliases: Map<ParsedDependency, ParsedDependency>
): void => {
  if (aliases.size === 0) {
    return;
  }

  const resolve = (node: ParsedDependency): ParsedDependency => {
    const visited = new Set<ParsedDependency>();
    let current = node;

    while (!visited.has(current)) {
      const target = aliases.get(current);

      if (!target) {
        break;
      }

      visited.add(current);
      current = target;
    }

    return current;
  };

  // Move anything the placeholder managed to collect onto the real node.
  for (const [alias, canonical] of aliases) {
    for (const dependencyType of DEPENDENCY_TYPES) {
      canonical[dependencyType].push(...alias[dependencyType]);
      alias[dependencyType].length = 0;
    }

    for (const edge of alias.requires) {
      edge.from = canonical;
      canonical.requires.push(edge);
    }

    alias.requires.length = 0;
  }

  // Repoint every inbound reference at the real node.
  for (const node of new Set(Object.values(packageMap))) {
    for (const dependencyType of DEPENDENCY_TYPES) {
      const dependencies = node[dependencyType];

      for (let index = 0; index < dependencies.length; index += 1) {
        dependencies[index] = resolve(dependencies[index]);
      }
    }

    for (const edge of node.requires) {
      edge.node = resolve(edge.node);
    }
  }
};

const processYarnV1 = (input: string, packageMap: Record<string, ParsedDependency>) => {
  const lineReader = createLineReader(input);
  const aliases = new Map<ParsedDependency, ParsedDependency>();
  let currentPackage: ParsedDependency | null = null;
  let currentDependencyType: DependencyType | null = null;

  for (const line of lineReader) {
    if (line === '') {
      continue;
    }

    const indentMatch = line.match(INDENT_PATTERN);
    const indentSize = indentMatch ? indentMatch[1].length : 0;

    if (indentSize === 0 && line.endsWith(':')) {
      const packageKeys = line
        .slice(0, -1)
        .split(', ')
        .map((packageKeyRaw) => packageKeyRaw.replace(QUOTE_PATTERN, ''));

      currentDependencyType = null;

      const existing = packageKeys
        .map((packageKey) => packageMap[packageKey])
        .filter((parsedPackage): parsedPackage is ParsedDependency => Boolean(parsedPackage));
      const parsedPackage = existing[0] ?? createNode('', '');

      for (const duplicate of existing) {
        if (duplicate !== parsedPackage) {
          aliases.set(duplicate, parsedPackage);
        }
      }

      for (const packageKey of packageKeys) {
        if (!parsedPackage.name) {
          const separatorIndex = packageKey.indexOf('@', 1);
          parsedPackage.name = packageKey.slice(0, separatorIndex);
        }

        packageMap[packageKey] = parsedPackage;
      }

      currentPackage = parsedPackage;

      continue;
    }

    if (indentSize === 2) {
      currentDependencyType = null;

      if (line.endsWith(':')) {
        const key = line.slice(indentSize, -1);

        if (isDependencyType(key)) {
          currentDependencyType = key;
        }
      } else {
        const separatorIndex = line.indexOf(' ', indentSize);
        const key = line.slice(indentSize, separatorIndex);
        const value = line.slice(separatorIndex + 1);

        if (key === 'version' && currentPackage) {
          currentPackage.version = value.replace(QUOTE_PATTERN, '');
        }
      }

      continue;
    }

    if (indentSize === 4 && currentDependencyType && currentPackage) {
      const separatorIndex = line.indexOf(' ', indentSize);
      const dependencyName = line.slice(indentSize, separatorIndex).replace(QUOTE_PATTERN, '');
      const dependencyRange = line.slice(separatorIndex + 1).replace(QUOTE_PATTERN, '');
      const dependencyKey = `${dependencyName}@${dependencyRange}`;

      let dependency = packageMap[dependencyKey];

      if (!dependency) {
        dependency = createNode(dependencyName, '');
        packageMap[dependencyKey] = dependency;
      }

      linkDependency(currentPackage, dependency, currentDependencyType, dependencyRange);
    }
  }

  mergeAliases(packageMap, aliases);
};

const processYarn = (input: string, packageMap: Record<string, ParsedDependency>) => {
  const pairReader = createYamlPairReader(input);
  const aliases = new Map<ParsedDependency, ParsedDependency>();
  const optionalDependencies: Array<[string, string]> = [];

  for (const pair of pairReader) {
    if (pair.path.length === 0 && !pair.value && DESCRIPTOR_PATTERN.test(pair.key)) {
      const packageKeys = pair.key.split(', ');
      const existing = packageKeys
        .map((packageKey) => packageMap[packageKey])
        .filter((candidate): candidate is ParsedDependency => Boolean(candidate));
      const parsedPackage = existing[0] ?? createNode('', '');

      for (const duplicate of existing) {
        if (duplicate !== parsedPackage) {
          aliases.set(duplicate, parsedPackage);
        }
      }

      packageMap[pair.key] = parsedPackage;

      for (const packageKey of packageKeys) {
        if (!parsedPackage.name) {
          const separatorIndex = packageKey.indexOf('@', 1);
          parsedPackage.name = packageKey.slice(0, separatorIndex);
        }

        packageMap[packageKey] = parsedPackage;
      }
    } else if (pair.path.length === 1 && pair.key === 'version' && pair.value) {
      const [packageKey] = pair.path;
      const parsedPackage = packageMap[packageKey];

      if (parsedPackage) {
        parsedPackage.version = pair.value;
      }
    } else if (pair.path.length === 2 && pair.value && isDependencyType(pair.path[1])) {
      const [packageKey, dependencyType] = pair.path;
      const dependencyName = pair.key;
      const dependencyRange = pair.value;
      const parsedPackage = packageMap[packageKey];
      const dependencyKey = `${dependencyName}@${dependencyRange}`;

      let dependency = packageMap[dependencyKey];

      if (!dependency) {
        dependency = createNode(dependencyName, '');
        packageMap[dependencyKey] = dependency;
      }

      if (parsedPackage) {
        linkDependency(parsedPackage, dependency, dependencyType, dependencyRange);
      }
    } else if (
      pair.path.length === 3 &&
      pair.value === 'true' &&
      pair.key === 'optional' &&
      pair.path[1] === 'dependenciesMeta'
    ) {
      optionalDependencies.push([pair.path[0], pair.path[2]]);
    }
  }

  for (const [packageKey, dependencyName] of optionalDependencies) {
    const parsedPackage = packageMap[packageKey];

    if (!parsedPackage) {
      continue;
    }

    const dependencyIndex = parsedPackage.dependencies.findIndex(
      (dependency) => dependency.name === dependencyName
    );

    if (dependencyIndex === -1) {
      continue;
    }

    const [dependency] = parsedPackage.dependencies.splice(dependencyIndex, 1);

    parsedPackage.optionalDependencies.push(dependency);

    const edge = parsedPackage.requires.find(
      (item) => item.node === dependency && item.type === 'dependencies'
    );

    if (edge) {
      edge.type = 'optionalDependencies';
    }
  }

  mergeAliases(packageMap, aliases);
};

const processRootDependencies = (
  packageJson: PackageJson,
  root: ParsedDependency,
  packageMap: Record<string, ParsedDependency>,
  isV1: boolean
): void => {
  for (const dependencyType of DEPENDENCY_TYPES) {
    const dependencies = packageJson[dependencyType];

    if (!dependencies) {
      continue;
    }

    for (const [dependencyName, dependencyRange] of Object.entries(dependencies)) {
      /*
       * Berry keys a plain semver range as `name@npm:<range>`, but anything
       * with its own protocol (`workspace:^`, `file:../x`, `patch:...`, an
       * `npm:alias@^1` alias) is keyed by the raw descriptor. Try both, or the
       * dependency is silently dropped and root ends up nearly empty.
       */
      const packageKey = isV1
        ? `${dependencyName}@${dependencyRange}`
        : `${dependencyName}@npm:${dependencyRange}`;
      const dependency =
        packageMap[packageKey] ?? packageMap[`${dependencyName}@${dependencyRange}`];

      if (dependency) {
        linkDependency(root, dependency, dependencyType, dependencyRange);
      }
    }
  }
};

export const parseYarn = (
  input: string,
  packageJson?: PackageJson,
  manifests: Record<string, PackageJson> = {}
): ParsedLockFile => {
  const isV1 = input.includes('yarn lockfile v1');
  const packageMap: Record<string, ParsedDependency> = Object.create(null);

  if (isV1) {
    processYarnV1(input, packageMap);
  } else {
    processYarn(input, packageMap);
  }

  const workspaces: Record<string, ParsedDependency> = Object.create(null);
  for (const [path, manifest] of Object.entries(manifests)) {
    const node = createNode(manifest.name ?? path);
    processRootDependencies(manifest, node, packageMap, isV1);
    workspaces[path] = node;
  }
  const root = createNode('root', '');

  if (packageJson) {
    root.version = packageJson.version ?? '';
    processRootDependencies(packageJson, root, packageMap, isV1);
  }

  return {
    type: 'yarn',
    workspaces,
    /*
     * A block header may register one node under several range aliases
     * (`punycode@^2.1.0, punycode@^2.1.1, punycode@^2.3.1:`), and the berry
     * branch additionally stores it under the joined header key, so the same
     * object shows up in the map several times. Dedupe by identity, keeping
     * first-occurrence order. Distinct nodes that merely share `name@version`
     * are untouched.
     */
    packages: Array.from(new Set(Object.values(packageMap))),
    root
  };
};
