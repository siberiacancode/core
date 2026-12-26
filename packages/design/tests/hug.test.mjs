import assert from 'node:assert/strict';
import { test } from 'node:test';

import { measureHugText } from '../src/engine/fonts.ts';

test('Hug uses current metrics instead of the exported estimate', () => {
  const box = { width: 63.84, height: 20 };
  const layer = {
    layoutSizingHorizontal: 'HUG',
    layoutSizingVertical: 'HUG',
    characters: 'Кластеры',
    style: { lineHeightPx: 20 }
  };
  measureHugText(layer, box, () => 66.7587);
  assert.deepEqual(box, { width: 67, height: 20 });
  layer.characters = 'One\nLonger';
  measureHugText(layer, box, (line) => line.length * 9);
  assert.deepEqual(box, { width: 54, height: 40 });
});
test('fixed width remains unchanged', () => {
  const box = { width: 64, height: 20 };
  measureHugText({ layoutSizingHorizontal: 'FIXED', characters: 'Кластеры' }, box, () => 66.7587);
  assert.equal(box.width, 64);
});
