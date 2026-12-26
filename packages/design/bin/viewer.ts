import type { UserConfig } from 'vite';

import { fileURLToPath } from 'node:url';

import { design } from '../src/server/plugin.ts';

export const viewerConfig = (directory: string, filename?: string): UserConfig => ({
  root: fileURLToPath(new URL('../viewer/', import.meta.url)),
  plugins: [design(directory, filename)],
  server: { host: '127.0.0.1', cors: false }
});
