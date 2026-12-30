import { describe, expect, it } from 'vitest';

import { parseYarn } from './yarn';

describe('parseYarn', () => {
  const workspaces = { 'packages/web': { dependencies: { lib: '~2.0.0' } } };
  it('Should resolve merged Classic ranges to the same dependency in two workspaces', () => {
    const result = parseYarn(
      `# yarn lockfile v1
app@^1:
  version "1.0.0"
  dependencies:
    lib "^2"
    alias "npm:@org/helper@^1"

"alias@npm:@org/helper@^1":
  version "1.2.0"

"paint@npm:picocolors":
  version "1.1.1"

lib@^2, lib@~2.0.0:
  version "2.0.3"`,
      { dependencies: { app: '^1', alias: 'npm:@org/helper@^1', paint: 'npm:picocolors' } },
      workspaces
    );
    const lib = result.root.dependencies[0].dependencies[0];
    expect(result.root.requires[1]).toMatchObject({
      alias: 'alias',
      node: { name: '@org/helper', version: '1.2.0' },
      range: { raw: 'npm:@org/helper@^1', resolved: '^1' }
    });
    expect(result.root.dependencies[0].dependencies[1]).toBe(result.root.dependencies[1]);
    expect(result.root.requires[2]).toMatchObject({
      alias: 'paint',
      node: { name: 'picocolors' },
      range: { raw: 'npm:picocolors', resolved: '*' }
    });
    expect(lib.version).toBe('2.0.3');
    expect(result.workspaces?.['packages/web'].dependencies[0]).toBe(lib);
  });

  it('Should preserve optional Berry dependencies and resolve scoped package names', () => {
    const result = parseYarn(
      `__metadata:
  version: 8
"app@npm:^1":
  version: 1.0.0
  dependencies:
    alias: "npm:@org/lib@^2"
  dependenciesMeta:
    alias:
      optional: true
"alias@npm:@org/lib@^2, @org/lib@npm:^2":
  version: 2.0.3`,
      { dependencies: { app: '^1', '@org/lib': '^2' } }
    );
    const [app] = result.root.dependencies;
    expect(app.dependencies).toHaveLength(0);
    expect(app.optionalDependencies[0]).toMatchObject({ name: '@org/lib', version: '2.0.3' });
    expect(app.requires[0]).toMatchObject({
      alias: 'alias',
      type: 'optionalDependencies',
      range: { resolved: '^2' }
    });
    expect(result.root.dependencies[1]).toBe(app.optionalDependencies[0]);
  });
});
