import assert from 'node:assert/strict';
import { test } from 'node:test';

import { toolShortcut } from '../src/app/components/Stage/shortcuts.ts';

test('stage shortcuts follow the physical key across keyboard layouts', () => {
  assert.equal(toolShortcut({ code: 'KeyC', key: 'c' }), 'c');
  assert.equal(toolShortcut({ code: 'KeyC', key: 'с' }), 'c');
  assert.equal(toolShortcut({ code: 'KeyC', key: 'С', shiftKey: true }), 'c');
  assert.equal(toolShortcut({ code: 'KeyV', key: 'м' }), 'v');
  assert.equal(toolShortcut({ code: 'KeyH', key: 'р' }), 'h');
  assert.equal(toolShortcut({ code: 'KeyI', key: 'ш' }), 'i');
});

test('stage shortcuts ignore composition and Alt and fall back when code is unavailable', () => {
  assert.equal(toolShortcut({ code: 'KeyC', key: 'с', isComposing: true }), undefined);
  assert.equal(toolShortcut({ code: 'KeyC', key: 'ç', altKey: true }), undefined);
  assert.equal(toolShortcut({ code: '', key: 'C' }), 'c');
  assert.equal(toolShortcut({ code: 'Unidentified', key: 'c' }), 'c');
});
