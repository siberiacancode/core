import { fileURLToPath } from 'node:url';
import { defineConfig } from 'tsdown';

const entry = {
  index: 'src/index.ts',
  'vite/index': 'src/server/plugin.ts',
  'codegen/index': 'src/codegen/index.ts'
};
export default defineConfig([
  {
    entry: ['bin/bin.ts'],
    outDir: 'dist/bin',
    format: 'es',
    target: 'node22',
    platform: 'node',
    dts: false,
    alias: { '../src/server/viewer.ts': fileURLToPath(new URL('./bin/viewer.ts', import.meta.url)) }
  },
  ...(['esm', 'cjs'] as const).map((format) => ({
    entry,
    format,
    fixedExtension: true,
    platform: 'node' as const,
    target: 'node22',
    outDir: `dist/${format}`,
    dts: true
  }))
]);
