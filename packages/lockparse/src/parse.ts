import type { PackageJson, ParsedLockFile } from './types';

import { parseBun } from './parsers/bun';
import { parseNpm } from './parsers/npm';
import { parsePnpm } from './parsers/pnpm';
import { parseYarn } from './parsers/yarn';
import { LOCK_TYPES } from './utils/constants';

export const parse = (
  input: string,
  name: keyof typeof LOCK_TYPES,
  packageJson?: PackageJson,
  workspaces?: Record<string, PackageJson>
): ParsedLockFile => {
  const lockFileType = LOCK_TYPES[name];

  switch (lockFileType) {
    case 'npm':
      return parseNpm(input);
    case 'yarn':
      return parseYarn(input, packageJson, workspaces);
    case 'pnpm':
      return parsePnpm(input);
    case 'bun':
      return parseBun(input);
    default:
      throw new Error(`Unsupported lock file type: ${name}`);
  }
};
