import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readDocument } from '../src/index.ts';
import { data } from './fixtures.mjs';

const title = { name: 'title-md/medium', styleType: 'TEXT' };

test('keeps the text style reference and its name when importing a file', () => {
  const document = structuredClone(data.document);
  document.children[0].children.push({
    id: 'styled-title',
    type: 'TEXT',
    name: 'Title',
    styles: { text: '20:26' }
  });
  const file = readDocument({ document, styles: { '20:26': title } });
  const text = file.document.children[0].children.at(-1);
  assert.equal(file.styles[text.styles.text].name, 'title-md/medium');
});

test('collects style definitions from multiple REST node exports', () => {
  const body = { name: 'body-md', styleType: 'TEXT' };
  const file = readDocument({
    nodes: {
      first: { document: { id: 'first', type: 'TEXT', name: 'Title' }, styles: { a: title } },
      missing: null,
      second: { document: { id: 'second', type: 'TEXT', name: 'Body' }, styles: { b: body } }
    }
  });
  assert.deepEqual(file.styles, { a: title, b: body });
});
