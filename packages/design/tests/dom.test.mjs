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

const red = { r: 1, g: 0, b: 0, a: 1 };
const blue = { r: 0, g: 0, b: 1, a: 1 };
const handles = [
  { x: 0.5, y: 0.5 },
  { x: 1, y: 0.5 },
  { x: 0.5, y: 1 }
];
const stops = [
  { position: 0, color: red },
  { position: 1, color: blue }
];

test('REST gradients use handle offsets, dimensions and paint opacity', async () => {
  for (const [type, expected] of [
    ['GRADIENT_LINEAR', 'linear-gradient(90deg, #FF000080 50%, #0000FF80 100%)'],
    [
      'GRADIENT_RADIAL',
      'radial-gradient(ellipse 170px 100px at 50% 50%, #FF000080 0%, #0000FF80 100%)'
    ],
    ['GRADIENT_ANGULAR', 'conic-gradient(from 90deg at 50% 50%, #FF000080 0%, #0000FF80 100%)']
  ]) {
    const fill = { type, opacity: 0.5, gradientStops: stops, gradientHandlePositions: handles };
    const layer = { id: 'g', type: 'FRAME', absoluteBoundingBox: box, fills: [fill] };
    const root = tree([layer]);
    assert.ok(generateSource(root).css.includes(expected));
    const tw = await generateCode(root, { framework: 'html', styles: 'tailwind' });
    assert.match(tw.files['styles.css'], /background-image:/);
    const vector = tree([
      { ...layer, type: 'VECTOR', fillGeometry: [{ path: 'M0 0L340 200L0 200Z' }] }
    ]);
    assert.match(generateSource(vector).markup, /fill="url\(#paintlayer1\)"/);
  }
});

test('one-sided borders and negative Auto Layout spacing only affect the intended edges and siblings', () => {
  const root = tree([
    {
      id: 'parent',
      type: 'FRAME',
      absoluteBoundingBox: box,
      layoutMode: 'HORIZONTAL',
      itemSpacing: -8,
      strokes: [{ type: 'SOLID', color: red }],
      individualStrokeWeights: { top: 1, bottom: 0, left: 0, right: 0 },
      children: ['a', 'b', 'c'].map((id) => ({
        id,
        type: 'RECTANGLE',
        absoluteBoundingBox: box,
        layoutPositioning: id === 'b' ? 'ABSOLUTE' : 'AUTO'
      }))
    }
  ]);
  const { css } = generateSource(root, { framework: 'html', styles: 'css', layout: 'adaptive' });
  assert.match(css, /box-shadow: inset 0px 1px 0 #FF0000;/);
  assert.equal(css.match(/margin-left: -8px/g).length, 1);
  assert.doesNotMatch(generateSource(root).css, /margin-left/);
});

test('mixed text keeps unstyled suffix, escaping and alignment across exports', () => {
  const root = tree([
    {
      id: 'text',
      type: 'TEXT',
      absoluteBoundingBox: box,
      characters: 'A<BC',
      style: { textAlignVertical: 'CENTER' },
      characterStyleOverrides: [0, 1, 1],
      styleOverrideTable: {
        1: { fontFamily: 'Pixelify Sans', fontSize: 20, fills: [{ type: 'SOLID', color: blue }] }
      }
    }
  ]);
  const { markup } = generateSource(root);
  assert.match(markup, /A<span style="[^"]*Pixelify Sans[^"]*#0000FF">&lt;B<\/span>C/);
  for (const framework of ['react', 'vue']) {
    const { code } = generateSource(root, { framework, styles: 'modules' });
    assert.match(code, /Pixelify Sans/);
    assert.doesNotMatch(code, /<B/);
  }
});

test('SVG falls back to the path stroke only when there are no stroke outlines', () => {
  const arrow = {
    id: 'arrow',
    type: 'VECTOR',
    absoluteBoundingBox: box,
    fillGeometry: [{ path: 'M0 0L4 4 8 0', windingRule: 'NONZERO' }],
    strokes: [{ type: 'SOLID', color: red }],
    strokeWeight: 1.33
  };
  for (const strokeGeometry of [undefined, []]) {
    const { markup } = generateSource(tree([{ ...arrow, strokeGeometry }]));
    assert.match(markup, /stroke="#FF0000" stroke-width="1.33"/);
  }
  const strokeGeometry = [{ path: 'M0 0L4 4L8 0Z' }];
  const { markup } = generateSource(tree([{ ...arrow, strokeGeometry }]));
  assert.doesNotMatch(markup, / stroke=/);
  assert.match(markup, /d="M0 0L4 4L8 0Z" fill="#FF0000"/);
});
