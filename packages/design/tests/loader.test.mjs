import assert from 'node:assert/strict';
import { test } from 'node:test';

import { loadProjects, readManifest } from '../src/app/loader/load.ts';
import { data, meta } from './fixtures.mjs';

const url = 'https://example.test/gallery/';
const signal = new AbortController().signal;

function serve(t, files) {
  const paths = [];
  t.mock.method(globalThis, 'fetch', async (request, init) => {
    init.signal.throwIfAborted();
    assert.ok(request.startsWith(url));
    const path = request.slice(url.length);
    paths.push(path);
    if (!Object.hasOwn(files, path)) return new Response(null, { status: 404 });
    const body = files[path];
    return body instanceof Response ? body : Response.json(body);
  });
  return paths;
}

test('loads a document with optional variables and no comments or images', async (t) => {
  const paths = serve(t, { 'file.json': data, 'variables.json': { meta } });
  const steps = [];
  const [project] = await loadProjects(
    { kind: 'document', url: `${url  }file.json` },
    signal,
    (phase) => steps.push(phase)
  );
  assert.deepEqual(steps, ['loading', 'preparing']);
  assert.deepEqual(project.meta, meta);
  assert.deepEqual(project.threads, []);
  assert.deepEqual(paths.sort(), ['file.json', 'images.json', 'variables.json']);
});

test('loads only the selected project from a manifest and attaches its assets', async (t) => {
  const entry = {
    key: 'mobile',
    path: 'projects/1.json',
    images: 'projects/1.images.json',
    fonts: 'projects/1.fonts.json'
  };
  const paths = serve(t, {
    'projects/core-design.json': [{ key: 'desktop', path: 'projects/0.json' }, entry],
    [entry.path]: { key: entry.key, file: data },
    [entry.images]: { icon: 'base64' },
    [entry.fonts]: '@font-face{}'
  });
  const list = await readManifest(`${url  }projects/core-design.json`, signal);
  const [project] = await loadProjects({ kind: 'build', url, entry: list[1] }, signal, () => {});
  assert.equal(project.file.images.icon, 'base64');
  assert.equal(project.fontCss, '@font-face{}');
  assert.ok(!paths.includes('projects/0.json'));
});

test('reports invalid projects and missing files and respects cancellation', async (t) => {
  serve(t, {
    'empty.json': [],
    'bad.json': {},
    'file.json': data,
    'images.json': new Response(null, { status: 500 })
  });
  await assert.rejects(readManifest(`${url  }empty.json`, signal), /empty project list/);
  const load = (path, requestSignal = signal) =>
    loadProjects({ kind: 'document', url: url + path }, requestSignal, () => {});
  await assert.rejects(load('file.json'), /images.json.*500/);
  await assert.rejects(load('missing.json'), /missing.json.*404/);
  await assert.rejects(load('file.json', AbortSignal.abort()), { name: 'AbortError' });
});
