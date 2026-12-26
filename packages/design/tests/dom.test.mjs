import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildScene, generateCode, generateSource } from '../src/index.ts';

const box = { x: 100, y: -80, width: 340, height: 200 };
function tree(children) {
  const file = {
    document: { type: 'DOCUMENT', id: 'file', children: [{ id: 'p', type: 'CANVAS', children }] }
  };
  return buildScene(file, { variables: {}, variableCollections: {} }, 'p').roots[0];
}
test('DOM uses the JSON bounds even for multiline HUG text, with local offsets and stable IDs', () => {
  const original = {
    id: 'a',
    type: 'FRAME',
    absoluteBoundingBox: box,
    children: [
      {
        id: 'x" onclick="bad',
        type: 'TEXT',
        layoutSizingHorizontal: 'HUG',
        layoutSizingVertical: 'HUG',
        style: { lineHeightPx: 15 },
        characters: '<b>\nlabel',
        absoluteBoundingBox: { x: 104.5, y: -88, width: 66.75, height: 35 }
      },
      { id: 'hidden', type: 'FRAME', visible: false }
    ]
  };
  const snapshot = structuredClone(original);
  const frame = tree([original]);
  const result = generateSource(frame, undefined, true, 4);
  assert.match(result.markup, /data-node-id="x&quot; onclick=&quot;bad"/);
  assert.doesNotMatch(result.markup, /hidden|<b>/);
  assert.match(result.css, /left: 4.5px/);
  assert.match(result.css, /top: -8px/);
  assert.match(result.css, /width: 66.75px/);
  assert.match(result.css, /height: 35px/);
  assert.deepEqual(original, snapshot);
});
test('variant state styles require explicit reversible CHANGE_TO interactions', async () => {
  const instance = { id: 'i', type: 'INSTANCE', componentId: 'main', absoluteBoundingBox: box };
  const master = { id: 'main', type: 'COMPONENT', absoluteBoundingBox: box };
  const target = {
    id: 'hover',
    type: 'COMPONENT',
    absoluteBoundingBox: box,
    fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0, a: 1 } }]
  };
  const nodes = [instance, master, target];
  assert.doesNotMatch(generateSource(tree(nodes)).css, /:hover/);
  master.interactions = ['ON_HOVER', 'ON_PRESS'].map((type) => ({
    trigger: { type },
    actions: [{ type: 'NODE', navigation: 'CHANGE_TO', destinationId: 'hover' }]
  }));
  const frame = tree(nodes);
  const result = generateSource(frame);
  assert.match(result.css, /:hover.*#FF0000/);
  assert.match(result.css, /:active.*#FF0000/);
  const tw = await generateCode(frame, { framework: 'html', styles: 'tailwind' });
  assert.match(tw.code, /hover:\[background-color:#FF0000\]/);
  assert.match(tw.files['styles.css'], /:hover/);
});
test('SVG paint identifiers are scoped per root and markup does not contain scripts', () => {
  const vector = tree([
    {
      id: 'v',
      type: 'VECTOR',
      absoluteBoundingBox: box,
      fillGeometry: [{ path: 'M0 0L1 1' }],
      radialGradient: {
        x: 5,
        y: 5,
        radius: 10,
        stops: [
          [0, '#000'],
          [1, '#fff']
        ]
      }
    }
  ]);
  const a = generateSource(vector, undefined, true, 0).markup;
  const b = generateSource(vector, undefined, true, 1).markup;
  assert.match(a, /url\(#paintroot0_layer1\)/);
  assert.match(b, /url\(#paintroot1_layer1\)/);
  assert.doesNotMatch(a, /<script/);
});
