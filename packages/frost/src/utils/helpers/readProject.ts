import type { PackageJson } from '@siberiacancode/lockparse';

import { glob, readdir, readFile } from 'node:fs/promises';
import { dirname, join, sep } from 'node:path';
import process from 'node:process';

import type { LockFileName, ProjectFiles } from '../../types';

const LOCK_FILES = {
  'package-lock.json': 'npm',
  'pnpm-lock.yaml': 'pnpm',
  'bun.lock': 'bun',
  'yarn.lock': 'yarn'
} as const;

export async function readProject(cwd = process.cwd()): Promise<ProjectFiles> {
  const entries = await readdir(cwd);
  const packageJson: PackageJson = JSON.parse(await readFile(join(cwd, 'package.json'), 'utf8'));

  const names = (Object.keys(LOCK_FILES) as LockFileName[]).filter((file) =>
    entries.includes(file)
  );

  const lockFileName =
    names.length === 1
      ? names[0]
      : names.find((name) => LOCK_FILES[name] === packageJson.packageManager?.split('@')[0]);

  if (!lockFileName)
    throw new Error(
      names.length
        ? 'Multiple lockfiles. Specify packageManager in package.json.'
        : 'No supported lockfile found'
    );

  const workspaces: Record<string, PackageJson> = {};

  if (lockFileName === 'yarn.lock' && packageJson.workspaces) {
    const patterns = Array.isArray(packageJson.workspaces)
      ? packageJson.workspaces
      : packageJson.workspaces.packages;

    for (const pattern of patterns) {
      if (pattern.startsWith('!') || pattern.startsWith('/') || pattern.split('/').includes('..'))
        throw new Error(`Unsupported workspace pattern: ${pattern}`);

      for await (const path of glob(`${pattern}/package.json`, {
        cwd,
        exclude: (entry) => entry.split(sep).includes('node_modules')
      })) {
        workspaces[dirname(path)] = JSON.parse(await readFile(join(cwd, path), 'utf8'));
      }
    }
  }

  return {
    packageJson,
    lockFileName,
    lockFile: await readFile(join(cwd, lockFileName), 'utf8'),
    workspaces
  };
}
