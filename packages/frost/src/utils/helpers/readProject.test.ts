import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { analyzeDependencies } from '../../analyzers/analyzeDependencies';
import { readProject } from './readProject';

describe('readProject', () => {
  it('Should read Yarn workspaces and skip installed packages', async () => {
    const cwd = await mkdtemp(join(tmpdir(), 'frost-yarn-'));
    try {
      await writeFile(join(cwd, 'package.json'), JSON.stringify({ workspaces: ['packages/**'] }));
      await writeFile(
        join(cwd, 'yarn.lock'),
        `"web@workspace:packages/web":
  version: 0.0.0-use.local
  dependencies:
    paint: "npm:picocolors@^1"
"paint@npm:picocolors@^1":
  version: 1.1.1`
      );
      const workspace = join('packages', 'web');
      const installed = join(workspace, 'node_modules', 'lib');
      await mkdir(join(cwd, installed), { recursive: true });
      const manifest = { name: 'web', dependencies: { paint: 'npm:picocolors@^1' } };
      await writeFile(join(cwd, workspace, 'package.json'), JSON.stringify(manifest));
      await writeFile(join(cwd, installed, 'package.json'), JSON.stringify({ name: 'lib' }));

      const project = await readProject(cwd);
      expect(project.workspaces).toEqual({ [workspace]: manifest });
      const { packages, errors } = analyzeDependencies(project);
      expect(errors).toEqual([]);
      expect(packages).toMatchObject([
        { name: 'picocolors', version: '1.1.1', direct: [{ workspace, range: '^1' }] }
      ]);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});
