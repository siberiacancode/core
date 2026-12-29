import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { readProject } from './readProject';

describe('readProject', () => {
  it('Should read Yarn workspaces and skip installed packages', async () => {
    const cwd = await mkdtemp(join(tmpdir(), 'frost-yarn-'));
    try {
      await writeFile(join(cwd, 'package.json'), JSON.stringify({ workspaces: ['packages/**'] }));
      await writeFile(join(cwd, 'yarn.lock'), '# yarn lockfile v1\n');
      const workspace = join('packages', 'web');
      const installed = join(workspace, 'node_modules', 'lib');
      await mkdir(join(cwd, installed), { recursive: true });
      await writeFile(join(cwd, workspace, 'package.json'), JSON.stringify({ name: 'web' }));
      await writeFile(join(cwd, installed, 'package.json'), JSON.stringify({ name: 'lib' }));

      const project = await readProject(cwd);
      expect(project.workspaces).toEqual({ [workspace]: { name: 'web' } });
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});
