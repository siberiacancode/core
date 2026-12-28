import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { test } from 'node:test';

import { createDesignProject, generateSource } from '../src/index.ts';
import { scan } from '../src/server/plugin.ts';

const document = {
  id: 'page',
  type: 'CANVAS',
  name: 'Page',
  children: [
    {
      id: 'sample',
      name: 'Title',
      type: 'TEXT',
      characters: 'Hello Привет',
      style: { fontFamily: 'Geist', italic: true },
      absoluteBoundingBox: { x: 0, y: 0, width: 150, height: 22 }
    }
  ]
};

test('project fonts use internal metadata, preserve subsets and respect the directory override', async (t) => {
  const root = await mkdtemp('./.test-fonts-');
  t.after(() => rm(root, { recursive: true, force: true }));
  const project = `${root}/design`;
  const custom = `${root}/shared`;
  const source = 'node_modules/@fontsource-variable/geist/files';
  await mkdir(project);
  await writeFile(`${project}/document.json`, JSON.stringify({ document }));
  assert.equal((await scan(project))[0].fontCss, undefined);
  const other = structuredClone(document);
  other.children[0].style.fontFamily = 'Example';
  await writeFile(`${root}/other.json`, JSON.stringify({ document: other }));
  const checked = JSON.parse(
    execFileSync(process.execPath, ['bin/bin.ts', 'validate', `${root}/other.json`])
  );
  assert.equal(checked.valid, true);
  assert.ok(
    checked.issues.some((issue) => issue.path === 'fonts' && issue.message.includes('example'))
  );
  await mkdir(`${project}/fonts/sub`, { recursive: true });
  await copyFile(`${source}/geist-latin-wght-italic.woff2`, `${project}/fonts/a.woff2`);
  await copyFile(`${source}/geist-cyrillic-wght-italic.woff2`, `${project}/fonts/sub/b.WOFF2`);
  const [local] = await scan(project);
  assert.equal(local.fontCss.match(/@font-face/g).length, 2);
  assert.match(
    local.fontCss,
    /font-family:'Geist';font-weight:100 900;font-style:italic;unicode-range:U\+/
  );
  assert.match(local.fontCss, /url\(\/__design-assets\/[a-f0-9]{64}\.woff2\)/);
  const node = createDesignProject(local.file, local.meta).pageScene('page').roots[0];
  assert.match(generateSource(node).css, /font-style: italic/);
  await mkdir(custom);
  await copyFile(`${source}/geist-latin-wght-normal.woff2`, `${custom}/anything.woff2`);
  await copyFile(
    'node_modules/@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2',
    `${custom}/Geist-Bold.woff2`
  );
  const exported = JSON.parse(
    execFileSync(process.execPath, [
      'bin/bin.ts',
      'export',
      project,
      '--fonts',
      custom,
      '--node',
      'sample'
    ])
  );
  assert.match(exported.files['index.html'], /fonts.css/);
  assert.match(exported.files['fonts.css'], /url\(\.\/fonts\/font-1.woff2\)/);
  assert.match(exported.assets['fonts/font-1.woff2'], /anything.woff2$/);
  const [shared] = await scan(project, 'document.json', custom);
  assert.equal(shared.fontCss.match(/@font-face/g).length, 1);
  assert.match(shared.fontCss, /font-style:normal/);
  assert.doesNotMatch(shared.fontCss, /Geist Mono/);
});
