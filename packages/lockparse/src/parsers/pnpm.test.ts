import { describe, expect, it } from 'vitest';

import { parsePnpm } from './pnpm';

describe('parsePnpm', () => {
  it('Should link workspace importers to the correct peer variant and its transitive dependencies', () => {
    const result = parsePnpm(`lockfileVersion: '9.0'
importers:
  .:
    dependencies:
      lib:
        specifier: ^1
        version: 1.0.0(peer@1.0.0)
  apps/web:
    dependencies:
      lib:
        specifier: ^1
        version: 1.0.0(peer@2.0.0)
snapshots:
  lib@1.0.0(peer@1.0.0):
    dependencies:
      peer: 1.0.0
  lib@1.0.0(peer@2.0.0):
    dependencies:
      peer: 2.0.0`);
    const [lib] = result.root.dependencies;
    const webLib = result.workspaces?.['apps/web'].dependencies[0];
    expect(webLib).not.toBe(lib);
    expect(lib.version).toBe('1.0.0');
    expect(lib.dependencies[0].version).toBe('1.0.0');
    expect(webLib?.dependencies[0].version).toBe('2.0.0');
  });
});
