import type { DependencyType, LockFileType } from '../../types';

export const DEPENDENCY_TYPES: DependencyType[] = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies'
];

export const LOCK_TYPES = {
  'package-lock.json': 'npm',
  'yarn.lock': 'yarn',
  'pnpm-lock.yaml': 'pnpm',
  'bun.lock': 'bun',
  npm: 'npm',
  yarn: 'yarn',
  pnpm: 'pnpm',
  bun: 'bun'
} as const satisfies Record<string, LockFileType>;

export const YAML_PAIR_PATTERN =
  /^(?<indent> *)(['"](?<quotedKey>[^"']+)["']|(?<key>[^:\s][^:]*)):( (["'](?<quotedValue>[^"']+)["']|(?<value>.+)))?$/;
export const SPACE_PATTERN = /^(?<spaces> *)[^ ]/;
