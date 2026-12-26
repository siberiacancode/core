import assert from 'node:assert/strict';
import { test } from 'node:test';
import ts from 'typescript';

import { buildScene, generateCode, generateSource } from '../src/index.ts';
import { images } from './fixtures.mjs';

const layer = (source = {}, children = []) => ({
  source: { type: 'FRAME', ...source },
  box: { width: 80, height: 24, x: 14, y: 12 },
  children
});
test('Exact rebases positions, hides invisible children and escapes user text', async () => {
  const text = layer({
    type: 'TEXT',
    characters: '</span><script>alert(1)</script>',
    style: { fontFamily: '</style><script>' }
  });
  text.box.x = 20;
  const result = await generateCode(layer({}, [text, layer({ visible: false })]));
  assert.match(result.files['styles.css'], /left: 6px/);
  assert.doesNotMatch(result.files['styles.css'], /layer3/);
  assert.doesNotMatch(result.preview, /<script>/);
  assert.match(result.preview, /&lt;script&gt;/);
});
test('Auto Layout distinguishes HUG, FILL and non-flow children', async () => {
  const root = layer({ layoutMode: 'HORIZONTAL', itemSpacing: 4, paddingLeft: 12 }, [
    layer({ type: 'TEXT', layoutSizingHorizontal: 'HUG' }),
    layer({ layoutSizingHorizontal: 'FILL' }),
    layer({ layoutPositioning: 'ABSOLUTE' })
  ]);
  const { files } = await generateCode(root, {
    framework: 'html',
    styles: 'tailwind',
    layout: 'adaptive'
  });
  const css = files['styles.css'];
  for (const rule of [
    'display: flex',
    'gap: 4px',
    'width: max-content',
    'flex: 1 1 0%',
    'position: absolute',
    'padding: 0px 0px 0px 12px'
  ])
    assert.ok(css.includes(rule), rule);
});
test('Export reuses images and emits parseable TSX for both styling modes', async () => {
  const root = buildScene(images, {}, 'images').roots[0];
  for (const styles of ['modules', 'tailwind']) {
    const result = await generateCode(root, { framework: 'react', styles });
    assert.equal(Object.keys(result.assets).length, 3);
    assert.match(result.preview, /data:image\//);
    assert.ok(result.code.includes('assets/image-1'));
    assert.ok(!result.code.includes('base64,'));
    assert.equal(!!result.files['Design.module.css'], styles === 'modules');
    assert.equal(
      ts.createSourceFile('Design.tsx', result.code, ts.ScriptTarget.Latest).parseDiagnostics
        .length,
      0
    );
  }
  assert.match(
    generateSource(root, { framework: 'html', styles: 'tailwind' }).markup,
    /src="data:image\//
  );
});
