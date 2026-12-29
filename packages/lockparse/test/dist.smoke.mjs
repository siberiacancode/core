import * as esm from '@siberiacancode/lockparse';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const require = createRequire(import.meta.url);
const cjs = require('@siberiacancode/lockparse');

test('built ESM and CommonJS packages exchange a serialized workspace graph', async () => {
  const input = await readFile(new URL('./fixtures/workspace.json', import.meta.url), 'utf8');
  assert.deepEqual(Object.keys(cjs).sort(), Object.keys(esm).sort());
  const parsed = esm.parse(input, 'package-lock.json');
  const restored = cjs.parseLockFileJson(esm.stringifyLockFile(parsed));
  const [lib] = restored.root.dependencies;
  assert.equal(lib.version, '1.2.0');
  assert.equal(restored.workspaces['packages/app'].dependencies[0], lib);
  assert.equal(lib.dependencies[0].dependencies[0], lib);
});
