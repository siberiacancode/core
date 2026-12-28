import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  createClickSequence,
  inRect,
  selectionRect,
  targetAt
} from '../src/app/components/Stage/helpers/selection.ts';

const frame = { id: 'root', source: {}, box: { x: 0, y: 0, width: 300, height: 500 } };
const group = {
  id: 'group',
  source: {},
  box: { x: 50, y: 50, width: 100, height: 100 },
  parent: frame
};
const label = {
  id: 'label',
  source: {},
  box: { x: 60, y: 70, width: 50, height: 20 },
  parent: group,
  children: []
};
const sibling = { ...label, id: 'other', box: { x: 60, y: 100, width: 50, height: 20 } };
group.children = [label, sibling];
frame.children = [group];
test('selection descends one level and preserves sibling scope', () => {
  assert.equal(targetAt(label), group);
  assert.equal(targetAt(label, group), group);
  assert.equal(targetAt(label, group, true), label);
  assert.equal(targetAt(sibling, label), sibling);
  assert.equal(targetAt(label, label, true), label);
  assert.equal(targetAt(undefined), undefined);
});
test('marquee normalizes drag direction and selects fully enclosed groups once', () => {
  const rect = selectionRect({ x: 155, y: 160 }, { x: 40, y: 40 });
  assert.deepEqual(inRect([frame], rect), ['group']);
  assert.deepEqual(inRect([frame], label.box), ['label']);
  assert.deepEqual(inRect([frame], frame.box), ['root']);
});

test('rapid clicks keep descending through nested groups and stop at leaf', () => {
  const clicks = createClickSequence();
  const child = { ...label, id: 'child', parent: label };
  const point = { x: 65, y: 75 };
  let selected;
  for (const [index, expected] of [group, label, child, child].entries()) {
    selected = clicks.next(child, selected, point, index * 80);
    assert.equal(selected, expected);
  }
});
test('timeout, moving, switching targets and resetting start a new sequence', () => {
  const clicks = createClickSequence();
  const p = { x: 70, y: 75 };
  assert.equal(clicks.next(label, undefined, p, 10), group);
  assert.equal(clicks.next(label, group, p, 570), group);
  assert.equal(clicks.next(label, group, { x: 91, y: 75 }, 650), group);
  assert.equal(clicks.next(sibling, group, { x: 91, y: 75 }, 730), group);
  clicks.reset();
  assert.equal(clicks.next(sibling, group, { x: 91, y: 75 }, 810), group);
});
