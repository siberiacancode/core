import type { UserConfig } from 'vite';

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import { design } from '../src/server/plugin.ts';

export const viewerConfig = (
  directory: string,
  filename?: string,
  { fonts }: { fonts?: string } = {}
): UserConfig => ({
  root: fileURLToPath(new URL('../viewer/', import.meta.url)),
  plugins: [design(directory, filename, fonts)],
  server: { host: '127.0.0.1', cors: false }
});

export const staticViewer = () => readFile(new URL('../static/index.html', import.meta.url));
