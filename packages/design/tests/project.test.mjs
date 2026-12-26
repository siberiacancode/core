import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { createDesignProject, generateCode } from '../src/index.ts';

const read = (file) =>
  JSON.parse(readFileSync(new URL(`../designs/${file}`, import.meta.url), 'utf8'));

test('Instances on different pages share a master and resolve variables independently', () => {
  const box = (x) => ({ x, y: 40, width: 80, height: 20 });
  const page = (id, child) => ({ id, type: 'CANVAS', children: [child] });
  const master = {
    id: 'button',
    name: 'Button',
    type: 'COMPONENT',
    absoluteBoundingBox: box(10),
    fills: [
      {
        type: 'SOLID',
        boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'VariableID:surface' } }
      }
    ],
    children: [{ id: 'label', type: 'TEXT', characters: 'OK', absoluteBoundingBox: box(15) }]
  };
  const instance = (id, x) => ({
    id,
    type: 'INSTANCE',
    componentId: 'button',
    absoluteBoundingBox: box(x)
  });
  const file = {
    document: {
      type: 'DOCUMENT',
      id: 'root',
      children: [
        page('a', master),
        page('b', instance('one', 100)),
        page('c', instance('two', 200))
      ]
    }
  };
  const project = createDesignProject(file, read('finch/variables.json').meta);
  const dark = project.pageScene('b', { theme: '1:1' });
  const light = project.pageScene('c');
  assert.equal(dark.byId.get('one').fill, '#17191C');
  assert.equal(light.byId.get('two').fill, '#FFFFFF');
  assert.equal(dark.byId.get('one;label').box.x, 105);
  assert.equal(light.byId.get('two;label').box.x, 205);
  assert.equal(master.children[0].absoluteBoundingBox.x, 15);
});
test('Vue exports compile the header and its shared Button in both style modes', async () => {
  const root = createDesignProject(read('framekit/document.json'), {})
    .pageScene('page:7')
    .byId.get('15:270');
  for (const styles of ['modules', 'tailwind']) {
    const { files } = await generateCode(root, { framework: 'vue', styles });
    assert.match(files['Design.vue'], /<Button\b/);
    assert.match(files['Button.vue'], /defineProps/);
    for (const [filename, code] of Object.entries(files)) {
      if (!filename.endsWith('.vue')) continue;
      const { descriptor, errors } = parse(code, { filename });
      assert.deepEqual(errors, []);
      const script = compileScript(descriptor, { id: filename });
      const template = compileTemplate({
        id: filename,
        filename,
        source: descriptor.template.content,
        compilerOptions: { bindingMetadata: script.bindings }
      });
      assert.deepEqual(template.errors, []);
    }
  }
});
