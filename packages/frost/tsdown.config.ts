import { defineConfig } from 'tsdown';

export default defineConfig([
  {
    entry: ['bin/bin.ts'],
    outDir: 'dist/bin',
    format: 'esm',
    platform: 'node',
    target: 'node22',
    sourcemap: true,
    dts: false
  },
  ...(['esm', 'cjs'] as const).map((format) => ({
    entry: ['src/index.ts'],
    fixedExtension: true,
    format,
    platform: 'node' as const,
    target: 'node22',
    outDir: `dist/${format}`,
    sourcemap: true,
    dts: true
  }))
]);
