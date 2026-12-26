import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { after, test } from 'node:test';
import ts from 'typescript';

import packageJson from '../package.json' with { type: 'json' };
import { buildScene, generateCode, validateDesign } from '../src/index.ts';
import { comments, data, header as file, meta } from './fixtures.mjs';

function cli(...args) {
  const result = spawnSync(
    process.execPath,
    ['--experimental-strip-types', 'bin/bin.ts', ...args],
    { encoding: 'utf8' }
  );
  return { status: result.status, ...JSON.parse(result.stdout) };
}
const project = mkdtempSync('./.test-design-');
after(() => rmSync(project, { recursive: true }));
writeFileSync(`${project}/document.json`, JSON.stringify(file));
test('validation rejects invalid node fields and returns paths consistently in CLI', () => {
  const bad = {
    document: {
      type: 'CANVAS',
      id: 'pg',
      name: 'test',
      children: [
        { id: 'a', name: 'X', type: 'TEXT', opacity: 2 },
        { id: 'b', type: 'INSTANCE', name: 'broken', componentId: 'missing' }
      ]
    }
  };
  const check = validateDesign(bad);
  assert.equal(check.valid, false);
  assert.deepEqual(
    check.issues.filter((i) => i.severity === 'error').map((i) => i.path),
    ['document.children[0].opacity', 'document.children[1].componentId']
  );
  const dir = mkdtempSync('./.test-design-');
  try {
    writeFileSync(`${dir}/document.json`, JSON.stringify(bad));
    const res = cli('validate', dir);
    assert.equal(res.status, 1);
    assert.deepEqual(res.issues, check.issues);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
test('input layer IDs and comments survive component extraction', () => {
  const validation = validateDesign(file);
  assert.deepEqual(validation.issues, []);
  const scene = buildScene(file, validation.meta, 'actions');
  assert.equal(scene.roots.length, 1);
  assert.equal([...scene.byId.values()].filter((n) => n.component).length, 2);
  const annotated = buildScene(data, meta, '0:1');
  for (const t of comments.comments)
    if (t.target.nodeId) assert.ok(annotated.byId.has(t.target.nodeId));
  const list = cli('list', project, '--page', 'actions');
  assert.equal(list.status, 0);
  assert.equal(list.pages[0].nodes.find((n) => n.id === 'button0').component, 'Button');
});
test('CLI emits the same two button variants as the viewer with both React style modes', async () => {
  const node = buildScene(file, { variables: {}, variableCollections: {} }, 'actions').byId.get(
    'header'
  );
  for (const styles of ['tailwind', 'modules']) {
    const r = await generateCode(node, { framework: 'react', styles });
    assert.equal(r.code.match(/<Button\b/g).length, 2);
    assert.match(r.code, /label="Отмена"/);
    assert.match(r.code, /variant="primary"/);
    assert.match(r.files['Components.tsx'], /export function Button/);
    for (const [name, source] of Object.entries(r.files))
      if (name.endsWith('tsx'))
        assert.equal(
          ts.createSourceFile(name, source, ts.ScriptTarget.Latest).parseDiagnostics.length,
          0
        );
    const out = cli('export', project, '--node', node.id, '--framework', 'react', '--css', styles);
    assert.equal(out.status, 0);
    assert.deepEqual(out.files, r.files);
  }
});

test('CLI resolves framework and CSS independently and keeps old commands working', () => {
  const run = (...options) => cli('export', project, '--node', 'header', ...options);
  assert.equal(run().css, 'plain');
  assert.equal(run('--framework', 'vue').css, 'tailwind');
  assert.equal(run('--css', 'tailwind').format, 'html-tailwind');
  const vue = run('--framework', 'vue', '--css', 'modules');
  assert.ok(vue.files['Design.vue']);
  assert.deepEqual(vue.files, run('--format', 'vue-modules').files);
  assert.ok(run('--format', 'json').files['node.json']);
  for (const args of [
    ['--framework', 'html', '--css', 'modules'],
    ['--framework', 'react', '--css', 'plain'],
    ['--framework', 'other'],
    ['--format', 'json', '--css', 'tailwind']
  ]) {
    const failure = run(...args);
    assert.equal(failure.status, 1);
    assert.match(failure.issues[0].message, /--css|--framework/);
  }
});

test('CLI reports package version, command help and unknown options', () => {
  const run = (...args) =>
    spawnSync(process.execPath, ['--experimental-strip-types', 'bin/bin.ts', ...args], {
      encoding: 'utf8'
    });
  const version = run('-v');
  assert.equal(version.status, 0);
  assert.equal(version.stdout.trim(), packageJson.version);
  const help = run('export', '-h');
  assert.equal(help.status, 0);
  assert.match(help.stdout, /--framework/);
  assert.doesNotMatch(help.stdout, /--port/);
  const error = cli('list', project, '--unknown');
  assert.equal(error.status, 1);
  assert.match(error.issues[0].message, /unknown/i);
});

test('build publishes nested projects without reading private comments', (t) => {
  const root = mkdtempSync('./.test-design-');
  t.after(() => rmSync(root, { recursive: true }));
  const input = `${root}/design`;
  const out = `${root}/site`;
  mkdirSync(`${input}/mobile`, { recursive: true });
  for (const dir of [input, `${input}/mobile`]) {
    writeFileSync(`${dir}/document.json`, JSON.stringify(file));
  }
  writeFileSync(
    `${input}/comments.json`,
    JSON.stringify(comments).replaceAll('Test', 'private-note')
  );
  writeFileSync(`${input}/mobile/comments.json`, '{invalid');
  const result = cli('build', input, '--out', out);
  assert.equal(result.status, 0, JSON.stringify(result));
  assert.equal(result.projects, 2);
  const html = readFileSync(`${out}/index.html`, 'utf8');
  assert.ok(html.includes('Core Design'));
  assert.ok(!html.includes('private-note'));
  const manifest = JSON.parse(readFileSync(`${out}/projects/core-design.json`, 'utf8'));
  assert.deepEqual(
    manifest.map((p) => p.key),
    ['.', 'mobile']
  );
  for (const entry of manifest) {
    assert.ok(entry.path.startsWith('./projects/'));
    const raw = readFileSync(`${out}/${entry.path}`, 'utf8');
    assert.ok(!raw.includes('private-note'));
    const project = JSON.parse(raw);
    assert.deepEqual(project.threads, []);
    assert.equal(project.key, entry.key);
    assert.equal(project.file.document.id, file.document.id);
  }
  writeFileSync(`${out}/keep.txt`, 'keep');
  assert.equal(cli('build', input, '-o', out).status, 1);
  assert.equal(readFileSync(`${out}/keep.txt`, 'utf8'), 'keep');
});
