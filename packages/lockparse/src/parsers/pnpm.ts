import type {
  DependencyEdge,
  DependencyType,
  ParsedDependency,
  ParsedLockFile,
  VersionRange
} from '../types';

import { parseRange } from '../range';
import { DEPENDENCY_TYPES } from '../utils/constants';
import { createNode, createYamlPairReader, linkDependency, resolveRange } from '../utils/helpers';

const isDependencyType = (value: string): value is DependencyType =>
  DEPENDENCY_TYPES.includes(value as DependencyType);

const computeVersion = (versionKey: string): string => {
  const peerDependenciesIndex = versionKey.indexOf('(');

  return peerDependenciesIndex === -1 ? versionKey : versionKey.slice(0, peerDependenciesIndex);
};

const getPackageKey = (depName: string, version: string) => {
  const target = version.replace(/^npm:/, '');
  return /^[^:(]*@/.test(target) ? target : `${depName}@${version}`;
};

const getOrCreatePackage = (
  packageMap: Record<string, ParsedDependency>,
  packageKey: string
): ParsedDependency => {
  const existingPackage = packageMap[packageKey];

  if (existingPackage) {
    return existingPackage;
  }

  const versionSeparator = packageKey.indexOf('@', 1);
  const packageName = packageKey.slice(0, versionSeparator);
  const packageVersion = packageKey.slice(versionSeparator + 1);
  const parsedPackage = createNode(packageName, computeVersion(packageVersion));

  packageMap[packageKey] = parsedPackage;

  return parsedPackage;
};

const tryLinkDependency = (
  parsed: ParsedDependency,
  depType: string,
  dependency: ParsedDependency,
  range: string | null,
  depName: string
): void => {
  if (isDependencyType(depType)) {
    linkDependency(parsed, dependency, depType, range, depName);
  }
};

const processPackages = (input: string) => {
  const workspaces: Record<string, ParsedDependency> = Object.create(null);
  const packageMap: Record<string, ParsedDependency> = Object.create(null);
  const catalogs: Record<string, string> = Object.create(null);
  const pendingCatalogs: { key: string; range: VersionRange; name: string }[] = [];
  const pairReader = createYamlPairReader(input);
  const root = createNode('root', '');

  const getRange = (specifier: string, depName: string, target: string) => {
    const range = parseRange(specifier);
    if (!range) return null;

    if (range.operator === 'catalog:') {
      const key = `${range.version || 'default'}\u0000${depName}`;
      if (catalogs[key]) resolveRange(range, target, catalogs[key]);
      else pendingCatalogs.push({ key, range, name: target });
    } else if (range.operator === 'npm:') {
      resolveRange(range, target, range.raw);
    }

    return range;
  };

  let specifier: string | undefined;
  let pendingEdge: DependencyEdge | undefined;

  for (const pair of pairReader) {
    if (pair.path.length === 1 && pair.path[0] === 'importers' && pair.key !== '.') {
      workspaces[pair.key] = createNode(pair.key);
    }

    if (
      pair.path.length === 3 &&
      pair.path[0] === 'catalogs' &&
      pair.key === 'specifier' &&
      pair.value
    ) {
      const [, catalog, depName] = pair.path;
      catalogs[`${catalog}\u0000${depName}`] = pair.value;
    }

    if (pair.path.length === 3 && pair.path[0] === 'importers') {
      specifier = undefined;
      pendingEdge = undefined;
    }

    if (pair.path.length === 4 && pair.path[0] === 'importers') {
      const [, importer, depType, depName] = pair.path;
      const target = importer === '.' ? root : workspaces[importer];

      if (pair.key === 'specifier' && pair.value) {
        specifier = pair.value;
        if (pendingEdge) pendingEdge.range = getRange(specifier, depName, pendingEdge.node.name);
      } else if (pair.key === 'version' && pair.value && isDependencyType(depType)) {
        const packageKey = getPackageKey(depName, pair.value);
        const dependency = getOrCreatePackage(packageMap, packageKey);
        const range = specifier ? getRange(specifier, depName, dependency.name) : null;

        linkDependency(target, dependency, depType, range, depName);
        if (!specifier) pendingEdge = target.requires.at(-1);
      }

      continue;
    }

    if (pair.path.length === 3 && pair.path[0] === 'snapshots') {
      const [, packageKey, depType] = pair.path;
      const parsedPackage = getOrCreatePackage(packageMap, packageKey);
      const depName = pair.key;
      const dependencyVersionKey = pair.value;

      if (!dependencyVersionKey) {
        continue;
      }

      const dependencyKey = getPackageKey(depName, dependencyVersionKey);
      const dependency = getOrCreatePackage(packageMap, dependencyKey);

      tryLinkDependency(parsedPackage, depType, dependency, dependencyVersionKey, depName);
    }
  }

  for (const { key, range, name } of pendingCatalogs) {
    if (catalogs[key]) resolveRange(range, name, catalogs[key]);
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
