import type { UserConfig } from 'vite';

import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { styleText } from 'node:util';
import { build } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

import packageJson from '../../package.json' with { type: 'json' };
import { design } from './plugin.ts';

const packageRoot = fileURLToPath(new URL('../../', import.meta.url));

export const viewerConfig = (
  directory = `${packageRoot}designs`,
  filename?: string,
  {
    fonts,
    packaged = false,
    staticBuild = false
  }: { fonts?: string; packaged?: boolean; staticBuild?: boolean } = {}
): UserConfig => ({
  root: packageRoot,
  base: './',
  plugins: [
    design(directory, filename, fonts),
    {
      name: 'core-design:welcome',
      configureServer({ httpServer, config }) {
        httpServer?.once('listening', () => {
          const title = styleText(['bold', 'cyan'], 'Core Design');
          const version = styleText('dim', `v${packageJson.version}`);
          config.logger.info(
            `\n  🧊 ${title} ${version}\n  May your pixels line up on the first try ✨\n`
          );
        });
      }
    },
    react(),
    tailwind(),
    !packaged && viteSingleFile()
  ],
  resolve: { alias: { '@': `${packageRoot}src` } },
  server: { host: '127.0.0.1', cors: false },
  build: {
    target: 'es2022',
    outDir: packaged ? 'dist/viewer' : staticBuild ? 'dist/static' : 'dist',
    emptyOutDir: packaged || staticBuild
  }
});

export const staticViewer = async () => {
  const config = viewerConfig(undefined, undefined, { staticBuild: true });
  const result = await build({
    ...config,
    mode: 'static',
    configFile: false,
    logLevel: 'silent',
    build: { ...config.build, write: false }
  });
  if ('output' in result) {
    const html = result.output.find((item) => item.fileName === 'index.html');
    if (html?.type === 'asset') return html.source;
  }
  throw new Error('Missing static viewer');
};
