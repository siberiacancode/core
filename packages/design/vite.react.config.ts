import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

import { design } from './src/server/plugin.ts';

export default defineConfig({
  plugins: [design(), react(), tailwind()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    target: 'es2022',
    outDir: 'dist/react',
    lib: {
      entry: 'src/react/Design.tsx',
      formats: ['es', 'cjs'],
      fileName: (format) => (format === 'es' ? 'index.mjs' : 'index.cjs')
    },
    rollupOptions: {
      external: /^react(?:-dom)?(?:\/|$)/,
      output: { banner: "'use client';", inlineDynamicImports: true }
    }
  }
});
