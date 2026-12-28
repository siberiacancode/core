import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';

import { images } from '../bin/images.ts';
import { createDesignProject, generateSource, validateDesign } from '../src/index.ts';
import { scan } from '../src/server/plugin.ts';

const pixel =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
const paint = { type: 'IMAGE', blendMode: 'NORMAL', imageRef: 'photo', scaleMode: 'FILL' };
const layer = {
  id: '1:2',
  name: 'Picture',
  type: 'FRAME',
  absoluteBoundingBox: { x: 0, y: 0, width: 40, height: 40 },
  fills: [paint],
  strokes: [{ ...paint, imageRef: 'ring' }],
  strokeWeight: 3
};
const file = { document: { id: '1:1', type: 'CANVAS', name: 'Page', children: [layer] } };
const response = (images) => ({ error: false, status: 200, meta: { images } });
function cli(...args) {
  const result = spawnSync(process.execPath, ['bin/bin.ts', ...args], { encoding: 'utf8' });
  return { status: result.status, ...JSON.parse(result.stdout) };
}
test('image diagnostics identify the reference and node without changing REST data', () => {
  const missing = validateDesign(file);
  assert.equal(missing.valid, true);
  assert.deepEqual(
    missing.issues.map((i) => [i.nodeId, i.path]),
    [
      ['1:2', 'document.children[0].fills[0].imageRef'],
      ['1:2', 'document.children[0].strokes[0].imageRef']
    ]
  );
  for (const invalid of [
    { images: {} },
    response({ photo: '../private.png' }),
    response({ photo: pixel }),
    response({ photo: 'javascript:bad' }),
    response({ photo: 'data:image/png;base64,abc' })
  ]) {
    const result = validateDesign(file, undefined, invalid);
    assert.equal(result.valid, false);
    assert.match(result.issues[0].path, /^images\.json/);
  }
  assert.equal(file.images, undefined);
});
test('CLI and viewer share the sidecar and export fills and strokes', async (t) => {
  const dir = mkdtempSync('./.test-images-');
  t.after(() => rmSync(dir, { recursive: true }));
  writeFileSync(`${dir}/document.json`, JSON.stringify(file));
  const url = 'https://example.org/photo.png';
  const input = `${dir}/source.json`;
  const manifest = `${dir}/images.json`;
  writeFileSync(input, JSON.stringify(response({ photo: url, ring: url, unrelated: url })));
  const bytes = Buffer.from(pixel.split(',')[1], 'base64');
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(bytes));
  await images.handler({ input, out: manifest });
  assert.equal(fetch.mock.callCount(), 1);
  const map = JSON.parse(readFileSync(manifest)).meta.images;
  assert.equal(map.photo, map.ring);
  assert.deepEqual(readFileSync(`${dir}/${map.photo}`), bytes);
  await assert.rejects(images.handler({ input, out: manifest }), { code: 'EEXIST' });
  assert.deepEqual(cli('validate', dir).issues, []);
  assert.match((await scan(dir))[0].file.images.photo, /^\/__design-assets\//);
  const json = cli('export', dir, '--node', '1:2', '--format', 'json');
  const refs = JSON.parse(json.files['images.json']).meta.images;
  assert.equal(refs.photo, refs.ring);
  assert.equal(refs.unrelated, undefined);
  assert.deepEqual(readFileSync(json.assets[refs.photo.slice(2)]), bytes);
  const dest = `${dir}/output`;
  assert.equal(cli('export', dir, '--node', '1:2', '--out', dest).status, 0);
  assert.deepEqual(readFileSync(`${dest}/assets/image-1.png`), bytes);
  const out = cli('export', dir, '--node', '1:2');
  assert.equal(out.status, 0);
  assert.match(out.files['index.html'], /object-fit:cover/);
  assert.match(out.files['index.html'], /mask-composite:exclude/);
  rmSync(`${dir}/${map.photo}`);
  const missing = cli('validate', dir);
  assert.equal(missing.status, 1);
  assert.equal(missing.issues[0].path, 'images.json.meta.images.photo');
  writeFileSync(`${dir}/images.json`, JSON.stringify(response({ photo: 42 })));
  const invalid = cli('validate', dir);
  assert.equal(invalid.status, 1);
  assert.equal(invalid.issues[0].path, 'images.json.meta.images.photo');
});

test('TILE repeats at the requested scale and STRETCH inverts the normalized crop', () => {
  for (const [mode, attributes, expected] of [
    ['TILE', { scalingFactor: 0.5 }, /background-image:url\(\.\/images.*scale\(0.5\)/],
    [
      'STRETCH',
      {
        imageTransform: [
          [0.5, 0, 0.25],
          [0, 1, 0]
        ]
      },
      /matrix\(2,0,0,1,-20,0\)/
    ],
    ['FIT', {}, /object-fit:contain/]
  ]) {
    const doc = structuredClone(file);
    Object.assign(doc.document.children[0].fills[0], attributes, { scaleMode: mode });
    const result = validateDesign(
      doc,
      undefined,
      response({ photo: './images/a.png', ring: './images/a.png' })
    );
    assert.deepEqual(result.issues, []);
    const root = createDesignProject(result.file, result.meta).pageScene('1:1').roots[0];
    assert.match(generateSource(root).markup, expected);
  }
});
