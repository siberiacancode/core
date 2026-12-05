import { defineConfig } from 'oxfmt';

import { oxfmt } from '@siberiacancode/oxfmt';

export default defineConfig({
  ...oxfmt,
  ignorePatterns: ['**/dist/**']
});
