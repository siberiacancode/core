import type { ParsedDependency, ParsedLockFile } from '../types';

import { DEPENDENCY_TYPES } from '../utils/constants';
import { createNode, linkDependency } from '../utils/helpers';

interface NpmLockFilePeerDependencyMeta {
  optional?: boolean;
}

interface NpmLockFilePackage {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  name: string;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, NpmLockFilePeerDependencyMeta>;
  version: string;
}

interface NpmLockFilePackageLink {
  link: true;
  resolved: string;
}

interface NpmLockFile {
  name: string;
  packages: Record<string, NpmLockFilePackage | NpmLockFilePackageLink>;
  version: string;
}

const NODE_MODULES = 'node_modules/';

const isPackageLink = (
  pkg: NpmLockFilePackage | NpmLockFilePackageLink
): pkg is NpmLockFilePackageLink => 'link' in pkg && pkg.link;

const processDependencyMap = (
  pkg: NpmLockFilePackage,
  parsed: ParsedDependency,
  packageMap: Record<string, ParsedDependency>,
  parentKey: string
) => {
  for (const depType of DEPENDENCY_TYPES) {
    const deps = pkg[depType];
    if (!deps) {
      continue;
    }

    for (const [depName, range] of Object.entries(deps)) {
      let currentPath = parentKey ? `${parentKey}/node_modules` : 'node_modules';
      let possiblePackage = packageMap[`${currentPath}/${depName}`];

      while (!possiblePackage) {
        const modulesIndex = currentPath.lastIndexOf(NODE_MODULES);
        if (modulesIndex === -1) {
          break;
        }
        currentPath = currentPath.slice(0, modulesIndex + NODE_MODULES.length - 1);
        possiblePackage = packageMap[`${currentPath}/${depName}`];
      }

      possiblePackage ??= packageMap[`node_modules/${depName}`];
      if (possiblePackage) {
        linkDependency(parsed, possiblePackage, depType, range, depName);
      }
    }
  }
};

const processPackages = (input: Record<string, NpmLockFilePackage | NpmLockFilePackageLink>) => {
  const workspaces: Record<string, ParsedDependency> = Object.create(null);
  const packageMap: Record<string, ParsedDependency> = Object.create(null);

  for (const [pkgKey, pkg] of Object.entries(input)) {
    if (isPackageLink(pkg)) {
      continue;
    }

    const modulesIndex = pkgKey.lastIndexOf(NODE_MODULES);
    const name = modulesIndex === -1 ? pkg.name : pkgKey.slice(modulesIndex + NODE_MODULES.length);

    packageMap[pkgKey] = createNode(pkg.name ?? name, pkg.version);
    if (pkgKey && modulesIndex === -1) workspaces[pkgKey] = packageMap[pkgKey];
  }

  for (const [pkgKey, pkg] of Object.entries(input)) {
    if (isPackageLink(pkg)) {
      continue;
    }
    processDependencyMap(pkg, packageMap[pkgKey], packageMap, pkgKey);
  }

  const root = packageMap[''];
  delete packageMap[''];

  return { packages: Object.values(packageMap), root, workspaces };
};

export const parseNpm = (input: string): ParsedLockFile => {
  let lockFile: NpmLockFile;

  try {
    lockFile = JSON.parse(input);
  } catch {
    throw new Error('Invalid JSON format');
  }

  const rootPackage = lockFile.packages?.[''];

  if (!rootPackage) {
    throw new Error('Invalid npm lock file: missing root package');
  }

  const { packages, root, workspaces } = processPackages(lockFile.packages);

  return { type: 'npm', packages, root, workspaces };
};
