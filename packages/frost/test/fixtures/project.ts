import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { ProjectFiles } from '../../src';

export const cwd = join(import.meta.dirname, 'project');
export const files: ProjectFiles = {
  packageJson: JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8')),
  lockFileName: 'pnpm-lock.yaml',
  lockFile: readFileSync(join(cwd, 'pnpm-lock.yaml'), 'utf8')
};
