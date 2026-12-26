import type { SceneNode } from './scene.ts';

import { componentName } from './components.ts';

const quoted = (value: string) =>
  JSON.stringify(value)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026')
    .replaceAll('}', '\\u007d');
export const vueText = (value: string) => `{{ ${quoted(value)} }}`;
const attribute = (value: string) => quoted(value).replaceAll('"', '&quot;');
const prop = (key: string, value: string) =>
  /^[\p{L}\p{N} _.-]+$/u.test(value) ? `${key}="${value}"` : `:${key}="${attribute(value)}"`;
interface Definition {
  cases: Map<string, string>;
  hasLabel: boolean;
  name: string;
}

export const vueComponents = (modules: boolean) => {
  const defs = new Map<string, Definition>();
  const reserved = new Set([
    'Design',
    'Component',
    'Teleport',
    'Suspense',
    'KeepAlive',
    'Transition',
    'TransitionGroup',
    'Slot',
    'Template',
    'CON',
    'PRN',
    'AUX',
    'NUL'
  ]);
  const call = (node: SceneNode, attr: string, body: string, pad: string) => {
    const component = node.component!;
    let def = defs.get(component.id);
    if (!def) {
      const name = componentName(component.name, reserved);
      def = { name, cases: new Map(), hasLabel: false };
      defs.set(component.id, def);
    }
    const label = component.label;
    const usesLabel = label !== undefined && body.includes(vueText(label));
    if (usesLabel) {
      body = body.replace(vueText(label), '{{ label }}');
      def.hasLabel = true;
    }
    let variant = component.variant ?? 'default';
    let index = 1;
    while (def.cases.has(variant) && def.cases.get(variant) !== body)
      variant = `${component.variant ?? 'default'}-${++index}`;
    def.cases.set(variant, body);
    const attrs = [attr];
    if (usesLabel) attrs.unshift(prop('label', label));
    if (component.variant || variant !== 'default') attrs.unshift(prop('variant', variant));
    return `${pad}<${def.name}\n${attrs.map((a) => `${pad}  ${a}`).join('\n')}\n${pad}/>`;
  };
  const finish = (entry: string, css: string) => {
    const files: Record<string, string> = {};
    const definitions = [...defs.values()];
    const file = (name: string, template: string, props = '') => {
      const imports = definitions
        .filter((d) => d.name !== name && template.includes(`<${d.name}\n`))
        .map((d) => `import ${d.name} from './${d.name}.vue';`)
        .join('\n');
      const script =
        [imports, props].filter(Boolean).join('\n\n') || 'defineOptions({ name: "Design" });';
      const style =
        modules && template.includes('$style.')
          ? '\n<style module src="./Design.module.css"></style>\n'
          : '';
      files[`${name}.vue`] =
        `<script setup lang="ts">\n${script}\n</script>\n\n<template>\n${template
          .split('\n')
          .map((l) => `  ${l}`)
          .join('\n')}\n</template>\n${style}`;
    };
    file('Design', entry);
    for (const def of definitions) {
      const cases = [...def.cases];
      const props = [];
      if (def.hasLabel) props.push('label?: string');
      if (cases.length > 1 || cases[0][0] !== 'default')
        props.push(`variant?: ${cases.map(([v]) => quoted(v)).join(' | ')}`);
      const button = def.name.endsWith('Button');
      const tag = button ? 'button' : 'div';
      const body =
        cases.length === 1
          ? cases[0][1]
          : cases
              .map(
                ([v, content], i) =>
                  `<template ${i === cases.length - 1 ? 'v-else' : `${i ? 'v-else-if' : 'v-if'}="variant === ${attribute(v)}"`}>${content}</template>`
              )
              .join('\n');
      file(
        def.name,
        `<${tag}${button ? ' type="button" style="border:0;padding:0;margin:0;appearance:none"' : ''}>${body}</${tag}>`,
        props.length
          ? `defineProps<{ ${props.join('; ')} }>();`
          : `defineOptions({ name: '${def.name}' });`
      );
    }
    if (modules) files['Design.module.css'] = css;
    return files;
  };
  return { call, finish };
};
