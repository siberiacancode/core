import type { DependencyType, ParsedDependency, ParsedLockFile } from '../types';

import { DEPENDENCY_TYPES } from '../utils/constants';
import { createNode, createYamlPairReader, linkDependency } from '../utils/helpers';

const isDependencyType = (value: string): value is DependencyType =>
  DEPENDENCY_TYPES.includes(value as DependencyType);

const computeVersion = (versionKey: string): string => {
  const peerDependenciesIndex = versionKey.indexOf('(');

  return peerDependenciesIndex === -1 ? versionKey : versionKey.slice(0, peerDependenciesIndex);
};

const getOrCreatePackage = (
  packageMap: Record<string, ParsedDependency>,
  packageKey: string,
  name?: string,
  versionKey?: string
): ParsedDependency => {
  const existingPackage = packageMap[packageKey];

  if (existingPackage) {
    return existingPackage;
  }

  const versionSeparator = packageKey.indexOf('@', 1);
  const packageName = name ?? packageKey.slice(0, versionSeparator);
  const packageVersion = versionKey ?? packageKey.slice(versionSeparator + 1);
  const parsedPackage = createNode(packageName, computeVersion(packageVersion));

  packageMap[packageKey] = parsedPackage;

  return parsedPackage;
};

const tryLinkDependency = (
  parsed: ParsedDependency,
  dependencyType: string,
  dependency: ParsedDependency,
  range: string | null
): void => {
  if (isDependencyType(dependencyType)) {
    linkDependency(parsed, dependency, dependencyType, range);
  }
};

const processPackages = (input: string) => {
  const workspaces: Record<string, ParsedDependency> = Object.create(null);
  const packageMap: Record<string, ParsedDependency> = Object.create(null);
  const pendingSpecifiers: Record<string, string> = {};
  const pairReader = createYamlPairReader(input);
  const root = createNode('root', '');

  for (const pair of pairReader) {
    if (pair.path.length === 4 && pair.path[0] === 'importers') {
      const [, importer, dependencyType, packageName] = pair.path;
      const target = importer === '.' ? root : (workspaces[importer] ??= createNode(importer));
      const specifierKey = `${importer}\u0000${dependencyType}\u0000${packageName}`;

      if (pair.key === 'specifier' && pair.value) {
        pendingSpecifiers[specifierKey] = pair.value;
      } else if (pair.key === 'version' && pair.value) {
        const versionKey = pair.value;
        const packageKey = `${packageName}@${versionKey}`;
        const dependency = getOrCreatePackage(packageMap, packageKey, packageName, versionKey);
        const range = pendingSpecifiers[specifierKey] ?? null;

        tryLinkDependency(target, dependencyType, dependency, range);
      }

      continue;
    }

    if (pair.path.length === 3 && pair.path[0] === 'snapshots') {
      const [, packageKey, dependencyType] = pair.path;
      const parsedPackage = getOrCreatePackage(packageMap, packageKey);
      const dependencyName = pair.key;
      const dependencyVersionKey = pair.value;

      if (!dependencyVersionKey) {
        continue;
      }

      const dependencyKey = `${dependencyName}@${dependencyVersionKey}`;
      const dependency = getOrCreatePackage(
        packageMap,
        dependencyKey,
        dependencyName,
        dependencyVersionKey
      );

      tryLinkDependency(parsedPackage, dependencyType, dependency, dependencyVersionKey);
    }
  }

  return {
    workspaces,
    packages: Object.values(packageMap),
    root
  };
};

export const parsePnpm = (input: string): ParsedLockFile => {
  if (!/^importers:/m.test(input) || !/^lockfileVersion:\s*['"]?9(?:\.\d+)?['"]?\s*$/m.test(input))
    throw new Error('Expected pnpm lockfile with importers (v9)');
  const { packages, root, workspaces } = processPackages(input);

  return {
    type: 'pnpm',
    workspaces,
    packages,
    root
  };
};
