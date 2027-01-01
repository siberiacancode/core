import { eslint } from '@siberiacancode/eslint';
import { ESLint } from 'eslint';
import assert from 'node:assert/strict';
import { it } from 'vitest';

const engine = new ESLint({
  overrideConfigFile: true,
  overrideConfig: await eslint({ design: true })
});

const lintTable = async (name, labels, master = {}) => {
  const table = {
    id: '16:32348',
    type: 'FRAME',
    name,
    children: [
      ...labels.map((characters) => ({ type: 'TEXT', characters })),
      { type: 'FRAME', children: [{ type: 'INSTANCE', componentId: '1:2' }] }
    ]
  };
  const document = {
    name: 'UI kit · TaskFooter',
    children: [{ name: 'CardContent', children: [table] }]
  };
  const [result] = await engine.lintText(
    JSON.stringify({ document, components: { '1:2': master } }),
    {
      filePath: 'design/document.json'
    }
  );
  return result.messages;
};

it('reports one error per variants table with the layer ID', async () => {
  for (const name of ['Variants', 'Table']) {
    const messages = await lintTable(name, ['Desktop', 'Mobile', 'Light', 'Dark']);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].ruleId, 'siberiacancode-design/component-format');
    assert.equal(messages[0].severity, 2);
    assert.match(messages[0].message, /TaskFooter.*16:32348.*Desktop, Mobile/);
  }
});

it('allows responsive examples and real variants', async () => {
  assert.deepEqual(await lintTable('Responsive', ['Desktop', 'Mobile']), []);
  assert.deepEqual(await lintTable('Variants', ['Default', 'Light', 'Dark']), []);
  assert.deepEqual(await lintTable('Table', ['Off', 'On'], { componentSetId: '1:3' }), []);
});

it('leaves public copies and unrelated JSON files alone', async () => {
  for (const path of ['public/design/document.json', 'package.json']) {
    const config = await engine.calculateConfigForFile(path);
    assert.equal(config?.rules['siberiacancode-design/component-format'], undefined);
  }
});

it('requires a single Default for standalone masters only in variant tables', async () => {
  for (const labels of [
    ['Steam', 'Xbox', 'Light', 'Dark'],
    ['Message', 'Default'],
    ['Default', 'Default'],
    ['Light', 'Dark']
  ]) {
    const messages = await lintTable('Variants', labels);
    assert.deepEqual(
      messages.map((message) => message.messageId),
      ['examples']
    );
    assert.deepEqual(await lintTable('Examples', labels), []);
  }
});

const lintInstances = async (children, components = {}) => {
  const document = { type: 'CANVAS', name: 'Tasks', children };
  const [result] = await engine.lintText(JSON.stringify({ document, components }), {
    filePath: 'design/document.json'
  });
  return result.messages;
};

const footer = { type: 'INSTANCE', name: 'Footer', id: '2:1', componentId: '1:1' };
const master = { type: 'COMPONENT', name: 'Footer', id: '1:1' };

it('checks references across the whole file and accepts external components', async () => {
  assert.deepEqual(await lintInstances([footer, master]), []);
  assert.deepEqual(await lintInstances([footer], { '1:1': { remote: true } }), []);
  for (const components of [{}, { '1:1': { remote: false } }]) {
    const [message] = await lintInstances([footer], components);
    assert.equal(message.ruleId, 'siberiacancode-design/valid-component-reference');
    assert.match(message.message, /Tasks Footer.*2:1.*1:1/);
  }
});

it('reports missing footer groups and copyright under a renamed mobile wrapper', async () => {
  const group = { type: 'FRAME', name: 'TextGroup' };
  const navigation = { type: 'FRAME', name: 'Navigation', children: [group] };
  const copyright = { type: 'TEXT', id: '1:4', name: 'Copyright' };
  const row = {
    type: 'FRAME',
    name: 'Row',
    children: [{ ...navigation, children: [group, { ...group, id: '1:3' }] }, copyright]
  };
  const component = { ...master, children: [row] };
  const messages = await lintInstances([
    component,
    {
      ...footer,
      children: [{ ...row, name: 'Content', children: [navigation] }]
    }
  ]);
  assert.equal(messages.length, 2);
  assert.ok(
    messages.every((message) => message.ruleId === 'siberiacancode-design/instance-structure')
  );
  assert.match(messages[0].message, /Navigation.*TextGroup.*1:3/);
  assert.match(messages[1].message, /Copyright.*1:4/);
  assert.deepEqual(await lintInstances([component, { ...footer, children: [row] }]), []);
});

it('allows optional layers, hidden layers, variable lists and text changes', async () => {
  const tab = { type: 'INSTANCE', name: 'Tab', componentId: '1:3' };
  const label = { type: 'TEXT', name: 'Label', characters: 'Hello' };
  const children = [
    tab,
    tab,
    label,
    { type: 'FRAME', visible: false },
    { type: 'FRAME', componentPropertyReferences: { visible: 'show' } }
  ];
  assert.deepEqual(
    await lintInstances(
      [
        { ...master, children },
        { ...footer, children: [tab, { ...label, characters: 'Hi' }] }
      ],
      { '1:3': { remote: true } }
    ),
    []
  );
});

it('limits overrides to the instance subtree and rejects structural fields', async () => {
  const overrides = [
    { id: '2:1', overriddenFields: ['size'] },
    { id: '2:2', overriddenFields: ['characters'] },
    { id: '1:1', overriddenFields: ['size'] },
    { id: '2:1', overriddenFields: ['children'] }
  ];
  const messages = await lintInstances([
    master,
    { ...footer, children: [{ id: '2:2', type: 'TEXT' }], overrides }
  ]);
  assert.equal(messages.length, 2);
  assert.ok(
    messages.every((message) => message.ruleId === 'siberiacancode-design/valid-instance-overrides')
  );
});
