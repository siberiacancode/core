import type {
  DependencyType,
  LockFileType,
  ParsedDependency,
  ParsedLockFile,
  VersionRange
} from './types';
import type { NodeVia } from './via';

import { indexNodes } from './graph';
import { DEPENDENCY_TYPES } from './utils/constants';
import { createNode } from './utils/helpers';
import { annotateVia } from './via';

export { indexNodes } from './graph';

/**
 * An edge without the `from` back-pointer: `from` is always the node that owns
 * the edge, so it is redundant in the serialised form (and it is exactly what
 * makes the in-memory graph circular).
 */
export interface SerializedRequirement {
  alias?: string;
  /** Id of the required node inside {@link SerializedLockFile.nodes}. */
  node: string;
  range: VersionRange | null;
  type: DependencyType;
}

export interface SerializedDependency {
  dependencies: string[];
  devDependencies: string[];
  /** Unique id of this node (`name@version`, `#2`-suffixed on collision). */
  id: string;
  name: string;
  optionalDependencies: string[];
  peerDependencies: string[];
  requires: SerializedRequirement[];
  version: string;
  /** Provenance, present only when serialised with `{ via: {} }`. */
  via: NodeVia;
}

export interface SerializedLockFile {
  /** Schema version of this JSON payload. */
  format: 1;
  /** Every reachable node, listed exactly once. Object graph -> flat table. */
  nodes: SerializedDependency[];
  /** Ids mirroring `ParsedLockFile.packages` (order and repeats preserved). */
  packages: string[];
  /** Id of the root node. */
  root: string;
  type: LockFileType;
  workspaces?: Record<string, string>;
}

export interface SerializeOptions {
  via?: {
    /**
     * Which dependency types `via` should follow. Defaults to all four.
     */
    types?: DependencyType[];
  };
}

/**
 * Flatten a {@link ParsedLockFile} into a cycle-free, JSON-safe structure:
 * every node is emitted once and all references become ids.
 *
 * Fixes both problems of `JSON.stringify(parse(...))`:
 *   1. `edge.from` points back at its own node (circular on *every* node);
 *   2. the dependency graph itself is cyclic (`a -> b -> a`) and shares nodes,
 *      so a naive tree dump would either throw or explode in size.
 */
export const serializeLockFile = (
  lockFile: ParsedLockFile,
  options: SerializeOptions = {}
): SerializedLockFile => {
  const { nodes, ids } = indexNodes(lockFile);
  const via = annotateVia(lockFile, { types: options.via?.types, ids, nodes });

  const idOf = (node: ParsedDependency): string => {
    const id = ids.get(node);

    if (id === undefined) {
      throw new Error(`Unreachable node: ${node.name}@${node.version}`);
    }

    return id;
  };

  return {
    format: 1,
    workspaces: Object.fromEntries(
      Object.entries(lockFile.workspaces ?? {}).map(([path, node]) => [path, idOf(node)])
    ),
    type: lockFile.type,
    root: idOf(lockFile.root),
    packages: lockFile.packages.map((parsedPackage) => idOf(parsedPackage)),
    nodes: nodes.map((node) => ({
      id: idOf(node),
      name: node.name,
      version: node.version,
      dependencies: node.dependencies.map((dependency) => idOf(dependency)),
      devDependencies: node.devDependencies.map((dependency) => idOf(dependency)),
      peerDependencies: node.peerDependencies.map((dependency) => idOf(dependency)),
      optionalDependencies: node.optionalDependencies.map((dependency) => idOf(dependency)),
      requires: node.requires.map((edge) => ({
        ...(edge.alias && { alias: edge.alias }),
        node: idOf(edge.node),
        type: edge.type,
        range: edge.range
      })),
      via: via.get(node) ?? []
    }))
  };
};

/** Convenience wrapper: `parse(...)` -> JSON text you can write to a file. */
export const stringifyLockFile = (
  lockFile: ParsedLockFile,
  space?: number | string,
  options: SerializeOptions = {}
): string => JSON.stringify(serializeLockFile(lockFile, options), null, space);

/**
 * Rebuild the in-memory object graph (shared references, cycles and the
 * `edge.from` back-pointers included) from {@link serializeLockFile} output.
 * `via` is derived data and is ignored here — re-serialise with `{ via: {} }`
 * to recompute it.
 */
export const deserializeLockFile = (data: SerializedLockFile): ParsedLockFile => {
  const nodesById = new Map<string, ParsedDependency>();

  for (const serialized of data.nodes) {
    nodesById.set(serialized.id, createNode(serialized.name, serialized.version));
  }

  const nodeOf = (id: string): ParsedDependency => {
    const node = nodesById.get(id);

    if (!node) {
      throw new Error(`Dangling reference: ${id}`);
    }

    return node;
  };

  for (const serialized of data.nodes) {
    const node = nodeOf(serialized.id);

    for (const dependencyType of DEPENDENCY_TYPES) {
      for (const id of serialized[dependencyType]) {
        node[dependencyType].push(nodeOf(id));
      }
    }

    for (const edge of serialized.requires) {
      node.requires.push({
        ...(edge.alias && { alias: edge.alias }),
        from: node,
        node: nodeOf(edge.node),
        type: edge.type,
        range: edge.range
      });
    }
  }

  return {
    type: data.type,
    workspaces: Object.fromEntries(
      Object.entries(data.workspaces ?? {}).map(([path, id]) => [path, nodeOf(id)])
    ),
    root: nodeOf(data.root),
    packages: data.packages.map((id) => nodeOf(id))
  };
};

/** Parse a JSON string produced by {@link stringifyLockFile}. */
export const parseLockFileJson = (input: string): ParsedLockFile =>
  deserializeLockFile(JSON.parse(input) as SerializedLockFile);
