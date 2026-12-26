import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildScene, generateSource, hitTest } from '../src/index.ts';

const layer = (id, x, y, width, height, props = {}) => ({
  id,
  name: id,
  type: 'FRAME',
  absoluteBoundingBox: { x, y, width, height },
  ...props
});

function scene(master, instances) {
  const document = {
    id: 'doc',
    type: 'DOCUMENT',
    children: [
      { type: 'CANVAS', id: 'components', children: [master] },
      { type: 'CANVAS', id: 'tracks', children: instances }
    ]
  };
  return buildScene({ document }, { variables: {}, variableCollections: {} }, 'tracks');
}
const track = layer('track', 0, 0, 295, 64, {
  type: 'COMPONENT',
  layoutMode: 'HORIZONTAL',
  itemSpacing: 8,
  paddingLeft: 12,
  paddingRight: 12,
  counterAxisAlignItems: 'CENTER',
  children: [
    layer('cover', 12, 12, 40, 40, { layoutSizingHorizontal: 'FIXED' }),
    layer('details', 60, 10, 151, 44, {
      layoutMode: 'VERTICAL',
      layoutSizingHorizontal: 'FILL',
      layoutSizingVertical: 'HUG',
      itemSpacing: 4,
      children: [
        layer('title', 60, 10, 151, 20, {
          type: 'TEXT',
          characters: 'Title',
          layoutSizingHorizontal: 'FILL'
        }),
        layer('artist', 60, 34, 151, 20, {
          type: 'TEXT',
          characters: 'Artist',
          layoutSizingHorizontal: 'FILL'
        })
      ]
    }),
    layer('actions', 219, 20, 64, 24, {
      layoutMode: 'HORIZONTAL',
      layoutSizingHorizontal: 'HUG',
      itemSpacing: 16,
      children: [layer('like', 219, 20, 24, 24), layer('more', 259, 20, 24, 24)]
    })
  ]
});
const instance = (id, width, height = 64, props = {}) =>
  layer(id, 100, 200, width, height, { type: 'INSTANCE', componentId: 'track', ...props });

test('a wider track expands its nested text and moves the controls without changing the master', () => {
  const original = structuredClone(track);
  const { byId, roots } = scene(track, [instance('wide', 412), instance('small', 295)]);
  assert.deepEqual(byId.get('wide;title').box, { x: 160, y: 210, width: 268, height: 20 });
  assert.equal(byId.get('wide;artist').box.width, 268);
  assert.equal(byId.get('wide;more').box.x, 476);
  assert.equal(byId.get('small;title').box.width, 151);
  assert.equal(byId.get('small;more').box.x, 359);
  assert.equal(hitTest(roots, { x: 480, y: 225 }).id, 'wide;more');
  assert.match(generateSource(roots[0]).css, /width: 268px/);
  assert.deepEqual(track, original);
});

test('a vertical stack shares spare height and excludes hidden and absolute layers', () => {
  const master = layer('track', 0, 0, 100, 100, {
    type: 'COMPONENT',
    layoutMode: 'VERTICAL',
    paddingTop: 10,
    paddingBottom: 20,
    paddingLeft: 4,
    paddingRight: 6,
    itemSpacing: 5,
    counterAxisAlignItems: 'MAX',
    children: [
      layer('a', 0, 0, 10, 10, { layoutSizingVertical: 'FILL', layoutSizingHorizontal: 'FILL' }),
      layer('hidden', 0, 0, 100, 100, { visible: false }),
      layer('overlay', 7, 9, 100, 100, { layoutPositioning: 'ABSOLUTE' }),
      layer('b', 0, 0, 20, 10, { layoutGrow: 1 }),
      layer('fixed', 0, 0, 15, 20, { layoutSizingVertical: 'FIXED' })
    ]
  });
  const { byId } = scene(master, [instance('v', 120, 200), instance('tiny', 120, 35)]);
  assert.deepEqual(byId.get('v;a').box, { x: 104, y: 210, width: 110, height: 70 });
  assert.deepEqual(byId.get('v;b').box, { x: 194, y: 285, width: 20, height: 70 });
  assert.equal(byId.get('v;fixed').box.y, 360);
  assert.equal(byId.get('v;overlay').box.x, 107);
  assert.equal(byId.get('tiny;a').box.height, 0);
  assert.equal(byId.get('tiny;fixed').box.height, 20);
});

test('exported children keep their own layout, even when the master has another width', () => {
  const { byId } = scene(track, [
    instance('explicit', 412, 64, {
      layoutMode: 'HORIZONTAL',
      children: [layer('override', 123, 215, 97, 30, { layoutSizingHorizontal: 'FILL' })]
    })
  ]);
  assert.deepEqual(byId.get('override').box, { x: 123, y: 215, width: 97, height: 30 });
});

test('nested instances shrink on both axes and recalculate HUG controls from their children', () => {
  const inner = structuredClone(track);
  inner.id = 'inner';
  inner.children[2].absoluteBoundingBox.width = 100;
  const list = layer('track', 0, 0, 315, 84, {
    type: 'COMPONENT',
    layoutMode: 'VERTICAL',
    paddingTop: 10,
    paddingBottom: 10,
    paddingLeft: 10,
    paddingRight: 10,
    children: [
      layer('row', 10, 10, 295, 64, {
        type: 'INSTANCE',
        componentId: 'inner',
        layoutSizingHorizontal: 'FILL',
        layoutSizingVertical: 'FILL'
      })
    ]
  });
  const file = {
    document: {
      type: 'DOCUMENT',
      id: 'file',
      children: [
        { type: 'CANVAS', id: 'masters', children: [inner, list] },
        { type: 'CANVAS', id: 'page', children: [instance('list', 280, 76)] }
      ]
    }
  };
  const { byId } = buildScene(file, { variables: {}, variableCollections: {} }, 'page');
  assert.deepEqual(byId.get('list;row').box, { x: 110, y: 210, width: 260, height: 56 });
  assert.equal(byId.get('list;row;title').box.width, 116);
  assert.deepEqual(byId.get('list;row;actions').box, { x: 294, y: 226, width: 64, height: 24 });
});

test('primary alignment respects asymmetric padding and negative gaps', () => {
  const master = layer('track', 0, 0, 100, 30, {
    type: 'COMPONENT',
    layoutMode: 'HORIZONTAL',
    paddingLeft: 10,
    paddingRight: 20,
    itemSpacing: -5,
    children: [layer('first', 0, 0, 20, 20), layer('last', 0, 0, 20, 20)]
  });
  for (const [primaryAxisAlignItems, first, last] of [
    ['MIN', 110, 125],
    ['CENTER', 177.5, 192.5],
    ['MAX', 245, 260],
    ['SPACE_BETWEEN', 110, 260]
  ]) {
    const { byId } = scene(master, [instance('test', 200, 30, { primaryAxisAlignItems })]);
    assert.equal(byId.get('test;first').box.x, first);
    assert.equal(byId.get('test;last').box.x, last);
  }
});

test('FILL redistributes space after min and max constraints', () => {
  const master = layer('track', 0, 0, 295, 64, {
    type: 'COMPONENT',
    layoutMode: 'HORIZONTAL',
    children: [{ maxWidth: 50 }, { minWidth: 120 }, {}].map((props, i) =>
      layer(`box${i}`, 0, 0, 50, 24, { layoutSizingHorizontal: 'FILL', ...props })
    )
  });
  const { roots } = scene(master, [instance('a', 240), instance('b', 400)]);
  assert.deepEqual(
    roots[0].children.map((n) => n.box.width),
    [50, 120, 70]
  );
  assert.deepEqual(
    roots[1].children.map((n) => n.box.width),
    [50, 175, 175]
  );
});

test('same-sized instances preserve exported positions including fractional offsets', () => {
  const master = structuredClone(track);
  master.children[0].absoluteBoundingBox.x = 13.375;
  const { byId } = scene(master, [instance('original', 295)]);
  assert.equal(byId.get('original;cover').box.x, 113.375);
});
