import { describe, expect, it } from 'vitest';

import { files } from '../../test/fixtures/project';
import { analyzeDependencies } from './analyzeDependencies';

describe('analyzeDependencies', () => {
  it('Should visit cycles once and report multiple versions across workspaces', () => {
    const { packages, duplicates } = analyzeDependencies(files);
    expect(packages).toHaveLength(3);
    expect(duplicates).toEqual([{ name: 'lib', versions: ['1.0.0', '2.0.0'] }]);
    expect(packages.find((dep) => dep.version === '2.0.0')?.direct).toEqual([
      { workspace: 'packages/site', type: 'devDependencies', range: '^2' }
    ]);
  });
  it('Should exclude development roots while keeping production subtrees', () => {
    expect(analyzeDependencies(files, { production: true }).summary).toMatchObject({
      direct: 1,
      transitive: 1,
      duplicates: 0
    });
  });
  it('Should retain a complete dependency path after filtering', () => {
    expect(analyzeDependencies(files, { include: ['helper'] }).packages[0].path).toEqual([
      '.',
      'lib@1.0.0',
      'helper@1.0.0'
    ]);
    expect(analyzeDependencies(files, { exclude: ['helper'] }).summary.total).toBe(2);
  });
  it('Should report missing direct dependencies', () => {
    const result = analyzeDependencies({
      ...files,
      packageJson: { dependencies: { missing: '^1', alias: 'npm:lib@^1' } }
    });
    expect(result.errors).toMatchObject([
      { source: 'lockfile', target: '. / missing' },
      { source: 'lockfile', target: '. / alias' }
    ]);
  });
});
