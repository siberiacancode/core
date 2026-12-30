import type { Catalogs, ParsedDependency, ParsedLockFile } from '../types';

import { DEPENDENCY_TYPES } from '../utils/constants';
import { createNode, getCatalogRange, linkDependency } from '../utils/helpers';

interface BunLockFileDependencyInfo {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

interface BunLockFileWorkspace extends BunLockFileDependencyInfo {
  name: string;
}

type BunLockFilePackage = [
  versionKey: string,
  _registry: string,
  packageInfo: BunLockFileDependencyInfo,
  hash: string
];

type BunLockFileWorkspacePackage = [versionKey: string];

type BunLockFilePackageEntry = BunLockFilePackage | BunLockFileWorkspacePackage;

interface BunLockFile {
  catalog?: Record<string, string>;
  catalogs?: Catalogs;
  packages: Record<string, BunLockFilePackageEntry>;
  workspaces?: Record<string, BunLockFileWorkspace>;
}

const TRAILING_COMMA_REGEX = /,(?=\s*[}\]])/g;

const getPackageInfo = (pkg: BunLockFilePackageEntry): BunLockFileDependencyInfo | undefined =>
  pkg[2];

const parseVersionKey = (
  versionKey: string
): {
  name: string;
  version: string;
} => {
  const versionIndex = versionKey.indexOf('@', 1);

  if (versionIndex === -1) {
    return {
      name: versionKey,
      version: ''
    };
  }

  return {
    name: versionKey.slice(0, versionIndex),
    version: versionKey.slice(versionIndex + 1)
  };
};

const findDependency = (
  name: string,
  packageMap: Record<string, ParsedDependency>,
  parentKey?: string
): ParsedDependency | undefined => {
  if (!parentKey) {
    return packageMap[name];
  }

  let currentKey = parentKey;

  while (currentKey) {
    const possiblePackage = packageMap[`${currentKey}/${name}`];

    if (possiblePackage) {
      return possiblePackage;
    }

    const separatorIndex = currentKey.lastIndexOf('/');

    if (separatorIndex === -1) {
      break;
    }

    currentKey = currentKey.slice(0, separatorIndex);
  }

  return packageMap[name];
};

const processDependencyMap = (
  pkg: BunLockFileDependencyInfo,
  parsed: ParsedDependency,
  packageMap: Record<string, ParsedDependency>,
  parentKey: string,
  catalogs?: Catalogs
) => {
  for (const depType of DEPENDENCY_TYPES) {
    const deps = pkg[depType];

    if (!deps) {
      continue;
    }

    for (const [depName, range] of Object.entries(deps)) {
      const possiblePackage = findDependency(depName, packageMap, parentKey);

      if (possiblePackage) {
        const catalogRange = getCatalogRange(catalogs, depName, range);
        linkDependency(parsed, possiblePackage, depType, range, depName, catalogRange);
      }
    }
  }
};

const processPackages = (
  workspaces: Record<string, BunLockFileWorkspace>,
  input: Record<string, BunLockFilePackageEntry>,
  catalogs: Catalogs
) => {
  const packageMap: Record<string, ParsedDependency> = Object.create(null);

  for (const [pkgKey, pkg] of Object.entries(input)) {
    const { name, version } = parseVersionKey(pkg[0]);

    packageMap[pkgKey] = createNode(name, version);
  }

  for (const [pkgKey, pkg] of Object.entries(input)) {
    const packageInfo = getPackageInfo(pkg);

    if (!packageInfo) {
      continue;
    }

    processDependencyMap(packageInfo, packageMap[pkgKey], packageMap, pkgKey);
  }

  const roots: Record<string, ParsedDependency> = Object.create(null);
  for (const [path, manifest] of Object.entries(workspaces)) {
    const node = createNode(manifest.name);
    const parentKey =
      path && packageMap[manifest.name]?.version.startsWith('workspace:') ? manifest.name : path;
    processDependencyMap(manifest, node, packageMap, parentKey, catalogs);
    roots[path] = node;
  }
  const root = roots[''];
  delete roots[''];

  return {
    workspaces: roots,
    packages: Object.values(packageMap),
    root
  };
};

export const parseBun = (input: string): ParsedLockFile => {
  let lockFile: BunLockFile;

  try {
    const normalizedInput = input.replaceAll(TRAILING_COMMA_REGEX, '');
    lockFile = JSON.parse(normalizedInput);
  } catch {
    throw new Error('Invalid JSON format');
  }

  const rootPackage = lockFile.workspaces?.[''];

  if (!rootPackage) {
    throw new Error('Invalid bun lock file: missing root package');
  }

  const catalogs = { default: lockFile.catalog ?? {}, ...lockFile.catalogs };
  const { packages, root, workspaces } = processPackages(
    lockFile.workspaces!,
    lockFile.packages,
    catalogs
  );

  return { type: 'bun', packages, root, workspaces };
};
