import { defineConfig } from 'vite';

import { viewerConfig } from './src/server/viewer.ts';

export default defineConfig(({ mode }) =>
  viewerConfig(undefined, undefined, {
    packaged: mode === 'package',
    staticBuild: mode === 'static'
  })
);
