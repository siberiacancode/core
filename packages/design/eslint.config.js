import { eslint } from '@siberiacancode/eslint';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./src/app/styles/globals.css', import.meta.url), 'utf8');
const classes = Array.from(
  new Set(Array.from(css.matchAll(/\.([a-z][\w-]*)/gi), (match) => match[1]))
);

export default eslint(
  {
    typescript: true,
    react: true,
    tailwind: {
      settings: { entryPoint: 'src/app/styles/globals.css', detectComponentClasses: true }
    },
    ignores: ['designs/**', 'dist/**', '.test-design-*/**', 'package-lock.json']
  },
  {
    name: 'design/node-tests',
    files: ['tests/**/*.mjs'],
    rules: { 'test/no-import-node-test': 'off' }
  },
  {
    name: 'design/code-output',
    files: ['src/engine/**/*.ts'],
    rules: { 'siberiacancode-tailwind/no-unknown-classes': 'off' }
  },
  {
    name: 'design/viewer-styles',
    files: ['src/**/*.tsx'],
    rules: {
      // The inspector uses local CSS state classes, with layout and portal synchronization.
      'ts/no-use-before-define': 'off',
      'react/set-state-in-effect': 'off',
      'react/purity': 'off',
      'siberiacancode-tailwind/no-unknown-classes': [
        'error',
        { ignore: [...classes, 'selected'].map((name) => `^${name}$`) }
      ]
    }
  }
);
