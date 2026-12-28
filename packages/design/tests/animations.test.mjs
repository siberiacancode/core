import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildScene, generateCode, generateSource, validateDesign } from '../src/index.ts';
import { meta } from './fixtures.mjs';

const layer = (id, type, children = []) => ({
  id,
  type,
  name: id,
  children,
  absoluteBoundingBox: { x: 0, y: 0, width: 24, height: 24 }
});
const documentOf = (...children) => ({
  document: layer('root', 'DOCUMENT', [layer('page', 'CANVAS', children)])
});
const scene = (...children) => buildScene(documentOf(...children), meta, 'page');
const plugin = (animation, keyframes) => ({ 'design-animations': { animation, keyframes } });
const variant = (id, destinationId, opacity, rotation = 0) => ({
  ...layer(id, 'COMPONENT', [{ ...layer(`${id}-icon`, 'RECTANGLE'), name: 'Icon', rotation }]),
  opacity,
  interactions: destinationId
    ? [
        {
          trigger: { type: 'AFTER_TIMEOUT', timeout: 50 },
          actions: [
            {
              type: 'NODE',
              navigation: 'CHANGE_TO',
              destinationId,
              transition: {
                type: 'SMART_ANIMATE',
                duration: 200,
                easing: { type: 'EASE_IN_AND_OUT' }
              }
            }
          ]
        }
      ]
    : []
});

test('Timed variants preserve pauses and unwrap child rotations through a full turn', () => {
  const variants = [0, 1, 2, 3].map((i) =>
    variant(String(i), String((i + 1) % 4), i % 2 ? 0.3 : 1, (i * Math.PI) / 2)
  );
  const set = layer('set', 'COMPONENT_SET', variants);
  const instance = { ...layer('instance', 'INSTANCE'), componentId: '0' };
  assert.equal(validateDesign(documentOf(set, instance)).valid, true);
  const { css } = generateSource(scene(set, instance).byId.get('instance'));
  assert.match(css, /1000ms linear infinite/);
  assert.match(css, /5% \{ opacity: 1; animation-timing-function: ease-in-out/);
  assert.match(css, /25% \{ opacity: 0.3;/);
  assert.match(css, /100% \{ rotate: 360deg;/);
});

test('One-shot transitions hold their last frame and broken references stay static', () => {
  const a = variant('a', 'b', 1);
  assert.equal(scene(a).roots[0].animation, undefined);
  assert.equal(scene(a, variant('b', null, 0)).roots[0].animation.timing, '250ms linear forwards');
});

test('Plugin presets override native animation on the same layer and inherit on instances', () => {
  const a = { ...variant('a', 'b', 1), sharedPluginData: plugin('spin 1s linear infinite') };
  const instance = { ...layer('instance', 'INSTANCE'), componentId: 'a' };
  const root = scene(a, variant('b', 'a', 0), instance).byId.get('instance');
  assert.match(
    generateSource(root, undefined, true, 4).css,
    /motion_root4_layer1 1s linear infinite/
  );
});

test('Custom keyframes are scoped per layer in previews and framework exports', async () => {
  const box = {
    ...layer('box', 'RECTANGLE'),
    sharedPluginData: plugin(
      'jump 800ms ease infinite',
      '@keyframes jump { 50% { transform: translateY(-4px); } }'
    )
  };
  const root = scene(layer('row', 'FRAME', [box, layer('plain', 'RECTANGLE')])).roots[0];
  for (const framework of ['html', 'react', 'vue']) {
    for (const styles of ['tailwind', framework === 'html' ? 'css' : 'modules']) {
      const { files, preview } = await generateCode(root, { framework, styles });
      assert.match(preview, /prefers-reduced-motion: no-preference/);
      assert.match(preview, /@keyframes motion_layer2/);
      assert.match(Object.values(files).join('\n'), /transform: translateY\(-4px\)/);
      assert.doesNotMatch(preview, /motion_layer3/);
    }
  }
});

test('Reject stylesheet injection and external resources in plugin data', () => {
  for (const value of ['url(https://example.org)', '</style><script>', '0; } body { opacity: 0']) {
    const box = {
      ...layer('box', 'RECTANGLE'),
      sharedPluginData: plugin('test 1s', `@keyframes test { to { opacity: ${value}; } }`)
    };
    const result = scene(box);
    assert.equal(result.roots[0].animation, undefined);
    assert.match(result.warnings.join(' '), /Invalid design-animations/);
  }
});

test('A hundred spinners share keyframes and one rule per timing', () => {
  const boxes = Array.from({ length: 100 }, (_, i) => ({
    ...layer(String(i), 'RECTANGLE'),
    sharedPluginData: plugin('spin 1s linear infinite')
  }));
  function render() {
    return generateSource(scene(layer('row', 'FRAME', boxes)).roots[0]).css;
  }
  const identical = render();
  assert.doesNotMatch(identical, /\.layer3\b/);
  boxes.forEach((box, i) => {
    box.absoluteBoundingBox.x = i * 24;
  });
  const css = render();
  assert.equal(css.match(/@keyframes/g).length, 1);
  assert.equal(css.match(/@media/g).length, 1);
  assert.equal(css.match(/animation: /g).length, 1);
  assert.match(css, /\.layer100, \.layer101 \{ animation: motion_layer2 1s linear infinite/);
  boxes[99].sharedPluginData = plugin('spin 2s linear infinite');
  const changed = render();
  assert.equal(changed.match(/@keyframes/g).length, 1);
  assert.equal(changed.match(/animation: /g).length, 2);
  assert.match(changed, /\.layer101 \{ animation: motion_layer2 2s linear infinite/);
});

test('Plugin warnings identify the source field once even on inherited instances', () => {
  const master = {
    ...layer('master', 'COMPONENT'),
    sharedPluginData: plugin('spin 1s infinite infinite')
  };
  const instance = { ...layer('instance', 'INSTANCE'), componentId: 'master' };
  const { valid, issues } = validateDesign(documentOf(master, instance));
  assert.equal(valid, true);
  assert.deepEqual(issues, [
    {
      severity: 'warning',
      plugin: 'design-animations',
      nodeId: 'master',
      path: 'document.children[0].children[0].sharedPluginData.design-animations.animation',
      message:
        'Invalid design-animations data on master: Invalid or repeated animation option: infinite'
    }
  ]);
});

test('Unknown namespaces are preserved and invalid known keyframes are reported', () => {
  const box = {
    ...layer('box', 'RECTANGLE'),
    sharedPluginData: { other: { animation: 'unknown' } }
  };
  assert.deepEqual(validateDesign(documentOf(box)).issues, []);
  assert.deepEqual(scene(box).roots[0].source.sharedPluginData, box.sharedPluginData);
  box.sharedPluginData = plugin('spin 1s', 123);
  const structure = validateDesign(documentOf(box), undefined, undefined, { validateScenes: false });
  assert.equal(structure.valid, true);
  assert.deepEqual(structure.issues, []);
  assert.equal(scene(box).issues.length, 1);
  const { issues } = validateDesign(documentOf(box));
  assert.equal(issues.length, 1);
  assert.match(issues[0].path, /design-animations\.keyframes$/);
});

test('Component definitions stay static in the viewer while instances and exports animate', () => {
  const master = {
    ...layer('master', 'COMPONENT'),
    sharedPluginData: plugin(
      'morph 1.6s ease-in-out infinite',
      '@keyframes morph { 50% { scale: 0.65; } }'
    )
  };
  const instance = { ...layer('instance', 'INSTANCE'), componentId: 'master' };
  const [definition, copy] = scene(master, instance).roots;
  assert.deepEqual(copy.animation.origin, { type: 'plugin', name: 'morph', custom: true });
  assert.doesNotMatch(generateSource(definition, undefined, true, 0).css, /@keyframes/);
  assert.match(generateSource(copy, undefined, true, 1).css, /@keyframes/);
  assert.match(generateSource(definition).css, /@keyframes/);
});
