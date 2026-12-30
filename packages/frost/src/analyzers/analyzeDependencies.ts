import type { ParsedDependency } from '@siberiacancode/lockparse';

import { parse } from '@siberiacancode/lockparse';
import { valid } from 'semver';

import type { AnalysisError, Dependency, Options, ProjectFiles } from '../types';

export function analyzeDependencies(files: ProjectFiles, options: Options = {}) {
  const { packageJson, lockFile, lockFileName, workspaces } = files;

  if (!lockFile.trim()) throw new Error('Empty lockfile');

  const graph = parse(lockFile, lockFileName, packageJson, workspaces);
  const errors: AnalysisError[] = [];
  const roots = { '.': graph.root, ...graph.workspaces };
  const localNames = new Set(Object.values(workspaces ?? {}).map((item) => item.name));

  if (graph.type === 'npm' || graph.type === 'bun') {
    for (const node of Object.values(graph.workspaces ?? {}))
      if (node.name) localNames.add(node.name);
  }

  if (graph.type === 'yarn' && packageJson.workspaces && !Object.keys(workspaces ?? {}).length)
    errors.push({
      source: 'lockfile',
      target: 'yarn.lock',
      message: 'Supply Yarn workspace manifests to analyze all projects'
    });

  const queue: { node: ParsedDependency; path: string[] }[] = [];
  const dependencies = new Map<string, Dependency>();
  const visited = new Set<ParsedDependency>();

  function visit(node: ParsedDependency, parent: string[], direct?: Dependency['direct'][number]) {
    if (localNames.has(node.name) || /^(?:link|workspace|file|portal):/.test(node.version)) return;

    const id = `${node.name}@${node.version}`;

    if (!valid(node.version)) {
      if (!visited.has(node))
        errors.push({ source: 'lockfile', target: id, message: 'Unresolved version' });

      visited.add(node);
      return;
    }

    const dep = dependencies.get(id) ?? {
      name: node.name,
      version: node.version,
      path: [...parent, id],
      direct: []
    };

    if (direct) dep.direct.push(direct);
    dependencies.set(id, dep);

    if (visited.has(node)) return;

    visited.add(node);
    queue.push({ node, path: dep.path });
  }

  for (const [workspace, root] of Object.entries(roots)) {
    const manifest = workspace === '.' ? packageJson : workspaces?.[workspace];

    for (const { alias, node, type, range } of root.requires) {
      if (options.production && type === 'devDependencies') continue;

      visit(node, [workspace], {
        workspace,
        type,
        range: range?.resolved ?? manifest?.[type]?.[alias ?? node.name] ?? range?.raw ?? null
      });
    }

    for (const field of ['dependencies', 'devDependencies'] as const) {
      if (options.production && field === 'devDependencies') continue;

      for (const [name, range] of Object.entries(manifest?.[field] ?? {})) {
        if (localNames.has(name) || /^(?:workspace|link|file|portal):/.test(range)) continue;

        if (!root.requires.some((edge) => (edge.alias ?? edge.node.name) === name))
          errors.push({
            source: 'lockfile',
            target: `${workspace} / ${name}`,
            message: 'Missing direct dependency in lockfile'
          });
      }
    }
  }

  for (const { node, path } of queue) {
    for (const edge of node.requires) {
      if (edge.type === 'devDependencies') continue;
      if (edge.type === 'peerDependencies' && !edge.node.version) continue;

      visit(edge.node, path);
    }
  }

  const packages = [...dependencies.values()].filter(
    ({ name }) =>
      (!options.include?.length || options.include.includes(name)) &&
      !options.exclude?.includes(name)
  );

  const duplicates = [...Map.groupBy(packages, ({ name }) => name)]
    .filter(([, entries]) => entries.length > 1)
    .map(([name, entries]) => ({ name, versions: entries.map(({ version }) => version) }));

  const direct = packages.filter((item) => item.direct.length).length;

  return {
    packageManager: graph.type,
    packages,
    duplicates,
    errors,
    summary: {
      total: packages.length,
      direct,
      transitive: packages.length - direct,
      duplicates: duplicates.length,
      workspaces: Object.keys(roots).length - 1
    }
  };
}
