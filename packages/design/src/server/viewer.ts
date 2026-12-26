import type { UserConfig } from 'vite';

import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { viteSingleFile } from 'vite-plugin-singlefile';

import { design } from './plugin.ts';

const packageRoot = fileURLToPath(new URL('../../', import.meta.url));

export const viewerConfig = (
  directory = `${packageRoot}designs`,
  filename?: string,
  { fonts, packaged = false }: { fonts?: string; packaged?: boolean } = {}
): UserConfig => ({
  root: packageRoot,
  plugins: [design(directory, filename, fonts), react(), tailwind(), !packaged && viteSingleFile()],
  resolve: { alias: { '@': `${packageRoot}src` } },
  server: { host: '127.0.0.1', cors: false },
  build: { target: 'es2022', outDir: packaged ? 'dist/viewer' : 'dist', emptyOutDir: packaged }
});
