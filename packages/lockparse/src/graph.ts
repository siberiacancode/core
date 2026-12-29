import type { ParsedDependency, ParsedLockFile } from './types';

import { DEPENDENCY_TYPES } from './utils/constants';

/**
 * Walk every node reachable from the root, the `packages` list and the child links.
 * Deduplication is by object identity (not by `name@version`), so two distinct
 * nodes that happen to share a name and version stay distinct.
 */
export const collectNodes = (lockFile: ParsedLockFile): ParsedDependency[] => {
  const ordered: ParsedDependency[] = [];
  const seen = new Set<ParsedDependency>();
  const queue: ParsedDependency[] = [];

  const visit = (node: ParsedDependency | null | undefined): void => {
    if (!node || seen.has(node)) {
      return;
    }

    seen.add(node);
    ordered.push(node);
    queue.push(node);
  };

  visit(lockFile.root);
  for (const workspace of Object.values(lockFile.workspaces ?? {})) visit(workspace);

  for (const parsedPackage of lockFile.packages) {
    visit(parsedPackage);
  }

  while (queue.length > 0) {
    const node = queue.pop() as ParsedDependency;

    for (const dependencyType of DEPENDENCY_TYPES) {
      for (const dependency of node[dependencyType]) {
        visit(dependency);
      }
    }

    for (const edge of node.requires) {
      visit(edge.node);
      visit(edge.from);
    }
  }

  return ordered;
};

/**
 * `name@version` is not guaranteed to be unique across node objects, so
 * collisions get a `#2`, `#3`, ... suffix. Ids stay stable for a given input.
 */
export const assignIds = (nodes: ParsedDependency[]): Map<ParsedDependency, string> => {
  const ids = new Map<ParsedDependency, string>();
  const used = new Set<string>();

  for (const node of nodes) {
    const base = `${node.name}@${node.version}`;
    let id = base;
    let counter = 2;

    while (used.has(id)) {
      id = `${base}#${counter}`;
      counter += 1;
    }

    used.add(id);
    ids.set(node, id);
  }

  return ids;
};

/**
 * Assign a stable unique id to every reachable node. Shared by the serializer
 * and by the provenance walk, so both label nodes exactly the same way.
 */
export const indexNodes = (
  lockFile: ParsedLockFile
): { ids: Map<ParsedDependency, string>; nodes: ParsedDependency[] } => {
  const nodes = collectNodes(lockFile);

  return { nodes, ids: assignIds(nodes) };
};
