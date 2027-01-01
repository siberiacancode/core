import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  anchor,
  buildScene,
  commentsSchema,
  createDesignProject,
  hitTest,
  readDocument,
  resolveVariable,
  screen,
  world,
  zoomAt
} from '../src/index.ts';
import { comments, data, meta } from './fixtures.mjs';

test('REST node selection keeps page and child IDs', () => {
  const node = data.document.children[0];
  assert.equal(
    readDocument({ nodes: { '0:1': { document: node } } }).document.children[0].id,
    '0:1'
  );
  assert.throws(
    () => readDocument({ document: { ...data.document, children: [node, node] } }),
    /duplicate/
  );
});
test('variables, explicit mode inheritance, missing values and alias cycles', () => {
  const m = structuredClone(meta);
  const v = m.variables['VariableID:surface'];
  const doc = structuredClone(data);
  doc.document.children[0].children[0].explicitVariableModes = { theme: '1:0' };
  const scene = buildScene(doc, m, '0:1', { theme: '1:1' });
  assert.equal(scene.roots[0].fill, '#FFFFFF');
  assert.equal(scene.roots[1].fill, '#17191C');
  assert.throws(() => resolveVariable(m, 'missing'), /Missing/);
  v.valuesByMode['1:0'] = { type: 'VARIABLE_ALIAS', id: v.id };
  assert.throws(() => resolveVariable(m, v.id), /Circular/);
});
test('hit test returns deepest layer, ignores hidden nodes and clips overflow', () => {
  const scene = buildScene(data, meta, '0:1');
  const p = { x: 51, y: 175 };
  const n = hitTest(scene.roots, p);
  assert.equal(n.source.type, 'TEXT');
  n.source.visible = false;
  assert.equal(hitTest(scene.roots, p).source.name, 'card');
  assert.equal(hitTest(scene.roots, { x: -5, y: 1 }), undefined);
});
test('visibility toggles affect hit testing without changing the original layer', () => {
  const project = createDesignProject(data, meta);
  const point = { x: 51, y: 175 };
  const layer = hitTest(project.pageScene('0:1').roots, point);
  const hidden = project.pageScene('0:1', {}, new Set([layer.id]));
  assert.equal(hitTest(hidden.roots, point).source.name, 'card');
  assert.equal(hitTest(project.pageScene('0:1').roots, point).id, layer.id);
});
test('instance expands master into translated children without mutating JSON', () => {
  const snapshot = structuredClone(data);
  const [master, instance] = buildScene(data, meta, '0:2').roots;
  assert.equal(instance.children[0].box.x, master.children[0].box.x + 365);
  assert.notEqual(instance.children[0].id, master.children[0].id);
  assert.deepEqual(data, snapshot);
});
test('zoom keeps the cursor fixed', () => {
  const p = { x: 44, y: 28 };
  const cam = { x: 4, y: 8, zoom: 0.5 };
  assert.deepEqual(screen(world(p, cam), zoomAt(cam, p, 2)), p);
});
test('comment anchors follow resized nodes and survive a missing target', () => {
  const { target } = commentsSchema.parse(comments).comments[0];
  const scene = buildScene(data, meta, '0:1');
  const node = scene.byId.get(target.nodeId);
  const start = anchor(target, scene);
  node.box.width += 100;
  assert.ok(Math.abs(anchor(target, scene).x - start.x - 98) < 1e-8);
  scene.byId.clear();
  assert.equal(anchor(target, scene), undefined);
});
test('horizontal stack without exported bounds uses gap and padding', () => {
  const file = structuredClone(data);
  const pg = file.document.children[0];
  pg.children = [
    {
      id: 'a',
      name: 'stack',
      type: 'FRAME',
      layoutMode: 'HORIZONTAL',
      paddingLeft: 4,
      itemSpacing: 8,
      children: pg.children
    }
  ];
  const root = buildScene(file, meta, pg.id).roots[0];
  assert.equal(root.children[1].box.x, 372);
  assert.equal(root.box.width, 732);
});
