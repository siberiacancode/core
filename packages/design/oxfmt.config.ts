import { oxfmt } from '@siberiacancode/oxfmt';
import { defineConfig } from 'oxfmt';

export default defineConfig({
  ...oxfmt,
  ignorePatterns: ['**/dist/**', 'designs/**', 'package-lock.json', '**/.test-design-*/**']
});
