import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  createDesignProject,
  embedImageFills,
  generateSource,
  validateDesign
} from '../src/index.ts';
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
    response({ photo: 'javascript:bad' }),
    response({ photo: 'data:image/png;base64,abc' })
  ]) {
    const result = validateDesign(file, undefined, invalid);
    assert.equal(result.valid, false);
    assert.match(result.issues[0].path, /^images\.json/);
  }
  assert.equal(file.images, undefined);
});
test('remote images only load with an explicit resolver', async () => {
  const url = 'https://example.org/photo.png';
  const input = response({ photo: url, ring: pixel });
  const result = validateDesign(file, undefined, input);
  assert.equal(result.valid, true);
  assert.equal(result.issues.length, 1);
  const calls = [];
  const map = await embedImageFills(input, async (value) => {
    calls.push(value);
    return pixel;
  });
  assert.deepEqual(calls, [url]);
  assert.equal(map.photo, map.ring);
});
test('CLI and viewer share the sidecar and export fills and strokes', async (t) => {
  const dir = mkdtempSync('./.test-images-');
  t.after(() => rmSync(dir, { recursive: true }));
  writeFileSync(`${dir}/document.json`, JSON.stringify(file));
  writeFileSync(`${dir}/source.json`, JSON.stringify(response({ photo: pixel, ring: pixel })));
  assert.deepEqual(cli('validate', dir, '--images', `${dir}/source.json`).issues, []);
  assert.equal(cli('images', `${dir}/source.json`, '--out', `${dir}/images.json`).count, 2);
  assert.equal(cli('images', `${dir}/source.json`, '--out', `${dir}/images.json`).status, 1);
  assert.deepEqual(cli('validate', dir).issues, []);
  assert.equal((await scan(dir))[0].file.images.photo, pixel);
  const out = cli('export', dir, '--node', '1:2');
  assert.equal(out.status, 0);
  assert.match(out.files['index.html'], /object-fit:cover/);
  assert.match(out.files['index.html'], /mask-composite:exclude/);
  writeFileSync(`${dir}/images.json`, JSON.stringify(response({ photo: 42 })));
  const invalid = cli('validate', dir);
  assert.equal(invalid.status, 1);
  assert.equal(invalid.issues[0].path, 'images.json.meta.images.photo');
});

test('TILE repeats at the requested scale and STRETCH inverts the normalized crop', () => {
  for (const [mode, attributes, expected] of [
    ['TILE', { scalingFactor: 0.5 }, /background-image:url\(data:image.*scale\(0.5\)/],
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
    const result = validateDesign(doc, undefined, response({ photo: pixel, ring: pixel }));
    assert.deepEqual(result.issues, []);
    const root = createDesignProject(result.file, result.meta).pageScene('1:1').roots[0];
    assert.match(generateSource(root).markup, expected);
  }
});
