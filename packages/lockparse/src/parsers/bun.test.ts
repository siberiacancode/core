import { describe, expect, it } from 'vitest';

import { parseBun } from './bun';

describe('parseBun', () => {
  it('Should prefer a nested version and keep the root version for workspace dependencies', () => {
    const result = parseBun(
      JSON.stringify({
        workspaces: {
          '': { name: 'root', dependencies: { lib: '^1' } },
          'apps/web': { name: 'web', dependencies: { helper: '^2' } }
        },
        packages: {
          lib: ['lib@1.0.0', '', { dependencies: { helper: '^1' } }, 'hash'],
          helper: ['helper@2.0.0', '', {}, 'hash'],
          'lib/helper': ['helper@1.0.0', '', {}, 'hash']
        }
      })
    );
    expect(result.root.dependencies[0].dependencies[0].version).toBe('1.0.0');
    expect(result.workspaces?.['apps/web'].dependencies[0].version).toBe('2.0.0');
  });
});
