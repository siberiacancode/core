import { describe, expect, it } from 'vitest';

import { parseBun } from './bun';

describe('parseBun', () => {
  it('Should resolve nested versions, aliases and catalogs across workspaces', () => {
    const result = parseBun(
      JSON.stringify({
        catalog: { lib: '^1' },
        catalogs: { legacy: { alias: 'npm:@org/helper@~1' } },
        workspaces: {
          '': { name: 'root', dependencies: { lib: 'catalog:', alias: 'npm:@org/helper@^2' } },
          'apps/web': { name: 'web', dependencies: { helper: '^2', alias: 'catalog:legacy' } }
        },
        packages: {
          web: ['web@workspace:apps/web'],
          alias: ['@org/helper@2.0.0', '', {}, 'hash'],
          'web/alias': ['@org/helper@1.0.0', '', {}, 'hash'],
          lib: ['lib@1.0.0', '', { dependencies: { helper: '^1' } }, 'hash'],
          helper: ['helper@2.0.0', '', {}, 'hash'],
          'lib/helper': ['helper@1.0.0', '', {}, 'hash']
        }
      })
    );
    expect(result.root.dependencies[0].dependencies[0].version).toBe('1.0.0');
    expect(result.root.requires[0].range).toMatchObject({ raw: 'catalog:', resolved: '^1' });
    expect(result.root.requires[1]).toMatchObject({
      alias: 'alias',
      node: { name: '@org/helper', version: '2.0.0' },
      range: { resolved: '^2' }
    });
    const web = result.workspaces?.['apps/web'];
    expect(web?.dependencies[0].version).toBe('2.0.0');
    expect(web?.requires[1]).toMatchObject({
      alias: 'alias',
      node: { name: '@org/helper', version: '1.0.0' },
      range: { raw: 'catalog:legacy', resolved: '~1' }
    });
  });
});
