import type {
  DependencyEdge,
  DependencyType,
  ParsedDependency,
  ParsedLockFile,
  VersionRange
} from './types';

import { indexNodes } from './graph';
import { DEPENDENCY_TYPES } from './utils/constants';

/** One edge of a chain, with the range the parent asked for. */
export interface ViaHop {
  from: string;
  range: VersionRange | null;
  to: string;
  type: DependencyType;
}

/** A full chain `root -> ... -> target`. */
export interface ViaChain {
  /** Depth of the target (1 = direct dependency of root). */
  depth: number;
  /** Id of root's direct dependency this chain goes through. */
  entry: string;
  /** Dependency type of the first edge, i.e. the `package.json` section. */
  entryType: DependencyType;
  hops: ViaHop[];
  /** Ancestors of the target, from root down to its immediate parent. */
  path: string[];
}

/** A `package.json` entry that (transitively) pulls the target in. */
export interface ViaEntry {
  id: string;
  name: string;
  type: DependencyType;
}

export interface ViaResult {
  /** Enumerated chains, shortest first. Capped by `maxChains`. */
  chains: ViaChain[];
  /**
   * Every direct dependency of root that leads to the target. Computed from
   * the ancestor set, so it stays exact even when `chains` was truncated.
   */
  entries: ViaEntry[];
  id: string;
  node: ParsedDependency;
  /** True when chain enumeration hit `maxChains` or `maxDepth`. */
  truncated: boolean;
}

export interface ViaOptions {
  /** Cap on enumerated chains per matching node. Default 100. */
  maxChains?: number;
  /** Skip chains longer than this many hops. Default 50. */
  maxDepth?: number;
  /** Which dependency types count as an edge. Defaults to all four. */
  types?: DependencyType[];
}

/**
 * Inbound edges per node — the graph only stores outbound ones, so answering
 * "who depends on X" without this index means rescanning every node.
 */
export const buildReverseIndex = (
  lockFile: ParsedLockFile,
  types: DependencyType[] = [...DEPENDENCY_TYPES]
): Map<ParsedDependency, DependencyEdge[]> => {
  const allowed = new Set(types);
  const inbound = new Map<ParsedDependency, DependencyEdge[]>();
  const { nodes } = indexNodes(lockFile);

  for (const node of nodes) {
    for (const edge of node.requires) {
      if (!allowed.has(edge.type)) {
        continue;
      }

      const existing = inbound.get(edge.node);

      if (existing) {
        existing.push(edge);
      } else {
        inbound.set(edge.node, [edge]);
      }
    }
  }

  return inbound;
};

/** Every node that can reach `target` by following edges downwards. */
const ancestorsOf = (
  target: ParsedDependency,
  inbound: Map<ParsedDependency, DependencyEdge[]>
): Set<ParsedDependency> => {
  const seen = new Set<ParsedDependency>();
  const queue: ParsedDependency[] = [target];

  while (queue.length > 0) {
    const node = queue.pop() as ParsedDependency;

    for (const edge of inbound.get(node) ?? []) {
      if (!seen.has(edge.from)) {
        seen.add(edge.from);
        queue.push(edge.from);
      }
    }
  }

  return seen;
};

/**
 * Answer "why is this package installed?" — every chain from the root down to
 * `name[@version]`, plus the `package.json` entries responsible for it.
 *
 * Walks the graph *upwards* from the target, so the cost is proportional to
 * the target's ancestors rather than to the whole tree. Returns one result per
 * matching node: the same `name@version` can be installed in several places
 * (nested npm paths, pnpm peer variants), and those are different packages.
 */
export const findVia = (
  lockFile: ParsedLockFile,
  name: string,
  version?: string,
  options: ViaOptions = {}
): ViaResult[] => {
  const types = options.types ?? [...DEPENDENCY_TYPES];
  const maxChains = options.maxChains ?? 100;
  const maxDepth = options.maxDepth ?? 50;
  const { nodes, ids } = indexNodes(lockFile);
  const inbound = buildReverseIndex(lockFile, types);
  const root = lockFile.root;

  const idOf = (node: ParsedDependency): string => ids.get(node) ?? `${node.name}@${node.version}`;

  const targets = nodes.filter(
    (node) => node.name === name && (version === undefined || node.version === version)
  );

  return targets.map((target) => {
    const chains: ViaChain[] = [];
    const stack: DependencyEdge[] = [];
    const onPath = new Set<ParsedDependency>([target]);
    let truncated = false;

    const toChain = (): ViaChain => {
      const hops = Array.from(stack)
        .reverse()
        .map((edge) => ({
          from: idOf(edge.from),
          to: idOf(edge.node),
          type: edge.type,
          range: edge.range
        }));

      return {
        hops,
        path: hops.map((hop) => hop.from),
        entry: hops[0].to,
        entryType: hops[0].type,
        depth: hops.length
      };
    };

    const visit = (node: ParsedDependency): void => {
      if (node === root) {
        chains.push(toChain());

        return;
      }

      if (chains.length >= maxChains || stack.length >= maxDepth) {
        truncated = true;

        return;
      }

      for (const edge of inbound.get(node) ?? []) {
        if (onPath.has(edge.from)) {
          continue;
        }

        onPath.add(edge.from);
        stack.push(edge);
        visit(edge.from);
        stack.pop();
        onPath.delete(edge.from);
      }
    };

    visit(target);
    chains.sort((left, right) => left.depth - right.depth);

    const ancestors = ancestorsOf(target, inbound);
    const entries: ViaEntry[] = [];

    for (const type of types) {
      for (const child of root[type]) {
        if (child !== target && !ancestors.has(child)) {
          continue;
        }

        const id = idOf(child);

        if (!entries.some((entry) => entry.id === id && entry.type === type)) {
          entries.push({ id, name: child.name, type });
        }
      }
    }

    return {
      id: idOf(target),
      node: target,
      chains: chains.slice(0, maxChains),
      entries,
      truncated: truncated || chains.length > maxChains
    };
  });
};

/** One reason a node is installed: a `package.json` entry and the route from it. */
export interface ViaOrigin {
  /**
   * The full route: root, then every package down to and including this node.
   * `chain[1]` is always the `package.json` entry, `chain.at(-2)` the
   * immediate parent, and `[root, self]` alone means a direct dependency.
   */
  chain: string[];
  /**
   * The `package.json` entry this route starts from — *not* the immediate
   * parent. Always equal to `chain[1]`.
   */
  node: ViaEntry;
}

/**
 * Provenance attached to a node: one entry per `package.json` dependency that
 * reaches it. Empty for root itself and for nodes unreachable from root.
 */
export type NodeVia = ViaOrigin[];

/**
 * Compute {@link NodeVia} for *every* node.
 *
 * One breadth-first walk per direct dependency of root: it yields both the set
 * of nodes that entry is responsible for and the shortest route from it, so
 * every node ends up with a separate chain per entry rather than a single
 * global one. Cost is `entries * (V + E)`; calling {@link findVia} per node
 * would instead be `V * (V + E)`.
 */
export const annotateVia = (
  lockFile: ParsedLockFile,
  options: {
    ids?: Map<ParsedDependency, string>;
    nodes?: ParsedDependency[];
    types?: DependencyType[];
  } = {}
): Map<ParsedDependency, NodeVia> => {
  const types = options.types ?? DEPENDENCY_TYPES;
  const allowed = new Set(types);
  const index =
    options.ids && options.nodes
      ? { ids: options.ids, nodes: options.nodes }
      : indexNodes(lockFile);
  const { nodes, ids } = index;
  const root = lockFile.root;
  const idOf = (node: ParsedDependency): string => ids.get(node) ?? `${node.name}@${node.version}`;
  const rootId = idOf(root);

  const result = new Map<ParsedDependency, ViaOrigin[]>();

  for (const node of nodes) {
    result.set(node, []);
  }

  // Distinct direct dependencies of root, in declaration order. The same node
  // declared in two sections counts as two entries.
  const entries: Array<{ id: string; name: string; node: ParsedDependency; type: DependencyType }> =
    [];
  const seenEntries = new Set<string>();

  for (const type of types) {
    for (const child of root[type]) {
      const key = `${idOf(child)}\u0000${type}`;

      if (seenEntries.has(key)) {
        continue;
      }

      seenEntries.add(key);
      entries.push({ node: child, id: idOf(child), name: child.name, type });
    }
  }

  for (const entry of entries) {
    // Breadth-first from this entry: first visit of a node is its shortest
    // route, and chains are extended as we go instead of walking back later.
    const chains = new Map<ParsedDependency, string[]>([[entry.node, [rootId, entry.id]]]);
    let frontier: ParsedDependency[] = [entry.node];

    result.get(entry.node)?.push({
      node: { id: entry.id, name: entry.name, type: entry.type },
      chain: [rootId, entry.id]
    });

    while (frontier.length > 0) {
      const next: ParsedDependency[] = [];

      for (const node of frontier) {
        const chain = chains.get(node) as string[];

        for (const edge of node.requires) {
          if (!allowed.has(edge.type) || edge.node === root || chains.has(edge.node)) {
            continue;
          }

          const childChain = [...chain, idOf(edge.node)];

          chains.set(edge.node, childChain);
          next.push(edge.node);
          result.get(edge.node)?.push({
            node: { id: entry.id, name: entry.name, type: entry.type },
            chain: childChain
          });
        }
      }

      frontier = next;
    }
  }

  return result;
};

/** Render a result the way `npm ls` would, one chain per line. */
export const formatVia = (result: ViaResult): string => {
  const lines = [
    result.id,
    `  from package.json: ${
      result.entries.map((entry) => `${entry.name} (${entry.type})`).join(', ') || '— unreachable'
    }`
  ];

  for (const chain of result.chains) {
    const steps = chain.hops.map((hop) => `${hop.to}${hop.range ? ` (${hop.range.raw})` : ''}`);

    lines.push(`  root > ${steps.join(' > ')}`);
  }

  if (result.truncated) {
    lines.push('  ... more chains omitted');
  }

  return lines.join('\n');
};
