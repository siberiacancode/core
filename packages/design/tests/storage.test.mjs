import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createServer } from 'vite';

import { design, scan } from '../src/server/plugin.ts';

test('nested projects, disk roundtrip, stale updates and invalid JSON', async () => {
  const root = await mkdtemp('./.test-design-');
  let server;
  try {
    await cp('designs/finch', `${root}/group/mobile`, { recursive: true });
    const [p] = await scan(root);
    assert.equal(p.key, 'group/mobile');
    server = await createServer({
      configFile: false,
      plugins: [design(root)],
      server: { host: '127.0.0.1', port: 0 },
      optimizeDeps: { noDiscovery: true }
    });
    await server.listen();
    const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
    const post = (body) =>
      fetch(`${origin}/__design`, {
        method: 'POST',
        headers: { origin, 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
    const request = { key: p.key, revision: p.revision, comments: p.threads };
    request.comments[0].status = 'review';
    assert.equal((await post(request)).status, 200);
    const file = `${root}/group/mobile/comments.json`;
    assert.equal(JSON.parse(await readFile(file)).comments[0].status, 'review');
    assert.equal((await post(request)).status, 409);
    assert.equal((await post({ ...request, key: '../other' })).status, 409);
    await writeFile(file, '{');
    assert.ok((await scan(root))[0].error);
  } finally {
    await server?.close();
    await rm(root, { recursive: true, force: true });
  }
});
