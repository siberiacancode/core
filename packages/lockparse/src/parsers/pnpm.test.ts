import { describe, expect, it } from 'vitest';

import { parsePnpm } from './pnpm';

describe('parsePnpm', () => {
  it('Should resolve workspace dependencies, peer variants, aliases and catalogs', () => {
    const result = parsePnpm(`lockfileVersion: '9.0'
importers:
  .:
    dependencies:
      '@scope/lib':
        specifier: ^1
        version: 1.0.0(peer@1.0.0)
      alias:
        specifier: npm:@scope/lib@^1
        version: '@scope/lib@1.0.0(peer@1.0.0)'
  apps/web:
    dependencies:
      '@scope/lib':
        version: 1.0.0(peer@2.0.0)
        specifier: 'catalog:'
      missing:
        specifier: catalog:unknown
        version: 2.0.0
  packages/empty: {}
catalogs:
  default:
    '@scope/lib':
      specifier: ^1.0.0
      version: 1.0.0
snapshots:
  '@scope/lib@1.0.0(peer@1.0.0)':
    dependencies:
      peer: 1.0.0
      remote: pkg@https://example.org/pkg@rev
      registry: pkg@npmjs:1.0.0
      scoped: '@scope/pkg@npmjs:1.0.0(peer@2.0.0)'
  '@scope/lib@1.0.0(peer@2.0.0)':
    dependencies:
      peer: 2.0.0
      url: https://example.org/pkg@rev
      git: git+ssh://git@example.org/org/pkg.git
      local: file:../@scope/pkg
      nested: 1.0.0(@scope/peer@2.0.0)
  pkg@https://example.org/pkg@rev:
    dependencies:
      child: 1.0.0
  pkg@npmjs:1.0.0:
    dependencies:
      child: 1.0.0
  '@scope/pkg@npmjs:1.0.0(peer@2.0.0)':
    dependencies:
      child: 1.0.0`);
    const [lib, alias] = result.root.requires;
    const [webLib, missing] = result.workspaces!['apps/web'].requires;
    expect(result.workspaces?.['packages/empty'].requires).toEqual([]);
    expect(webLib.node).not.toBe(lib.node);
    expect(lib.node.version).toBe('1.0.0');
    expect(lib.node.dependencies[0].version).toBe('1.0.0');
    expect(webLib.node.dependencies[0].version).toBe('2.0.0');

    expect(webLib.range).toMatchObject({ raw: 'catalog:', resolved: '^1.0.0' });
    expect(missing.range?.raw).toBe('catalog:unknown');
    expect(missing.range?.resolved).toBeUndefined();

    expect(alias.node).toBe(lib.node);
    expect(alias.alias).toBe('alias');
    expect(alias.range).toMatchObject({ raw: 'npm:@scope/lib@^1', resolved: '^1' });
    expect(lib.node.requires.slice(1)).toMatchObject([
      { alias: 'remote', node: { name: 'pkg', version: 'https://example.org/pkg@rev' } },
      { alias: 'registry', node: { name: 'pkg', version: 'npmjs:1.0.0' } },
      { alias: 'scoped', node: { name: '@scope/pkg', version: 'npmjs:1.0.0' } }
    ]);
    for (const dependency of lib.node.dependencies.slice(1))
      expect(dependency.dependencies).toMatchObject([{ name: 'child', version: '1.0.0' }]);

    expect(webLib.node.dependencies.map(({ name }) => name)).toEqual([
      'peer',
      'url',
      'git',
      'local',
      'nested'
    ]);
    for (const edge of webLib.node.requires) expect(edge.alias).toBeUndefined();
  });
});
