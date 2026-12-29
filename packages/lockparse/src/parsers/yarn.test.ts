import { describe, expect, it } from 'vitest';

import { parseYarn } from './yarn';

describe('parseYarn', () => {
  const manifest = { dependencies: { app: '^1' } };
  const workspaces = { 'packages/web': { dependencies: { lib: '~2.0.0' } } };
  it('Should resolve merged Classic ranges to the same dependency in two workspaces', () => {
    const result = parseYarn(
      `# yarn lockfile v1
app@^1:
  version "1.0.0"
  dependencies:
    lib "^2"

lib@^2, lib@~2.0.0:
  version "2.0.3"`,
      manifest,
      workspaces
    );
    const lib = result.root.dependencies[0].dependencies[0];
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
    "@org/lib": "npm:^2"
  dependenciesMeta:
    "@org/lib":
      optional: true
"@org/lib@npm:^2":
  version: 2.0.3`,
      manifest
    );
    const [app] = result.root.dependencies;
    expect(app.dependencies).toHaveLength(0);
    expect(app.optionalDependencies[0]).toMatchObject({ name: '@org/lib', version: '2.0.3' });
    expect(app.requires[0].type).toBe('optionalDependencies');
  });
});
