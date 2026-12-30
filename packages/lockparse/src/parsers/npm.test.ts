import { describe, expect, it } from 'vitest';

import { parseNpm } from './npm';

describe('parseNpm', () => {
  it('Should resolve nested dependencies before hoisted ones and preserve aliases', () => {
    const result = parseNpm(
      JSON.stringify({
        packages: {
          '': { dependencies: { lib: '^1', alias: 'npm:@org/helper@^2' } },
          'node_modules/lib': { version: '1.0.0', dependencies: { helper: '^1', shared: '^2' } },
          'node_modules/lib/node_modules/helper': { version: '1.2.0' },
          'node_modules/helper': { version: '2.0.0' },
          'node_modules/shared': { version: '2.0.1' },
          'node_modules/alias': { name: '@org/helper', version: '2.0.0' }
        }
      })
    );
    const [lib, alias] = result.root.dependencies;
    expect(lib.dependencies.map((dep) => dep.version)).toEqual(['1.2.0', '2.0.1']);
    expect(alias.name).toBe('@org/helper');
    expect(result.root.requires[1]).toMatchObject({
      alias: 'alias',
      range: { raw: 'npm:@org/helper@^2', resolved: '^2' }
    });
  });
});
