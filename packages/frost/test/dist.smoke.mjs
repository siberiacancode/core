import * as esm from '@siberiacancode/frost';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { createTestApi } from './fixtures/api.mjs';

const require = createRequire(import.meta.url);
const cjs = require('@siberiacancode/frost');

test('published runtime dependencies can be installed outside the workspace', () => {
  const { dependencies } = require('@siberiacancode/frost/package.json');
  for (const [name, specifier] of Object.entries(dependencies))
    assert.doesNotMatch(specifier, /^(workspace|link|file):/, name);
});

const cwd = fileURLToPath(new URL('./fixtures/project', import.meta.url));

test('built ESM and CommonJS packages analyze a project through the public API', async (context) => {
  const api = await createTestApi();
  context.after(api.close);
  const options = { cwd, registry: api.registry, osvUrl: api.osvUrl, nodeVersion: '22.0.0' };
  assert.deepEqual(Object.keys(cjs).sort(), Object.keys(esm).sort());
  const [imported, required] = await Promise.all([esm.analyze(options), cjs.analyze(options)]);
  assert.deepEqual(imported.errors, []);
  assert.deepEqual(required.errors, []);
  assert.equal(imported.summary.dependencies.total, 3);
  assert.equal(imported.summary.vulnerabilities.severities.high, 1);
  assert.deepEqual(imported.summary, required.summary);
  assert.deepEqual(imported.vulnerabilities, required.vulnerabilities);
});
