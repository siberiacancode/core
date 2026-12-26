import type { SceneNode } from './scene.ts';

const literal = (s: string) => JSON.stringify(s).replaceAll('<', '\\u003c');
const indent = (s: string) =>
  s
    .split('\n')
    .map((l) => `  ${l}`)
    .join('\n');
interface Definition {
  cases: Map<string, string>;
  hasLabel: boolean;
  name: string;
}

export const componentName = (input: string, reserved: Set<string>) => {
  const base = input
    .replace(/[^a-z0-9]+([a-z0-9])?/gi, (_, ch) => ch?.toUpperCase() ?? '')
    .replace(/^[a-z]/, (s) => s.toUpperCase());
  let name = /^[A-Z]/.test(base) ? base : 'Component';
  while (reserved.has(name)) name += 'View';
  reserved.add(name);
  return name;
};

// Keep the positioned root at its call site. A variant owns its internal layers.
export function reactComponents() {
  const defs = new Map<string, Definition>();
  const reserved = new Set(['Design', 'React', 'URL', 'Object', 'String', 'Array', 'Number']);
  function call(n: SceneNode, attr: string, tag: string, content: string, pad: string) {
    const c = n.component!;
    let def = defs.get(c.id);
    if (!def) {
      const name = componentName(c.name, reserved);
      def = { name, cases: new Map(), hasLabel: false };
      defs.set(c.id, def);
    }
    const button = def.name.endsWith('Button');
    const element = button ? 'button' : tag;
    const label = c.label;
    const marker = label === undefined ? '' : `{${literal(label)}}`;
    const usesLabel = !!marker && content.includes(marker);
    if (usesLabel) {
      content = content.replace(marker, '{label}');
      def.hasLabel = true;
    }
    const body = `<${element}${
      button ? ' type="button" style={{border:0,padding:0,margin:0,appearance:"none"}}' : ''
    } className={className}>${content}</${element}>`;
    let variant = c.variant ?? 'default';
    // Preserve genuine instance overrides instead of reusing incompatible markup.
    let i = 1;
    while (def.cases.has(variant) && def.cases.get(variant) !== body)
      variant = `${c.variant ?? 'default'}-${++i}`;
    def.cases.set(variant, body);
    const property = (v: string) =>
      /^[\p{L}\p{N} _.-]+$/u.test(v) ? literal(v) : `{${literal(v)}}`;
    const lines = [`<${def.name}`];
    if (c.variant || variant !== 'default') lines.push(`  variant=${property(variant)}`);
    if (usesLabel) lines.push(`  label=${property(label!)}`);
    lines.push(`  ${attr}`, '/>');
    return lines.map((l) => pad + l).join('\n');
  }
  function finish(inline: boolean, modules: boolean, entry: string) {
    const names = [...defs.values()]
      .map((d) => d.name)
      .filter((name) => entry.includes(`<${name}\n`));
    const source = [...defs.values()]
      .map((d) => {
        const entries = [...d.cases];
        const useVariant = entries.length > 1 || entries[0][0] !== 'default';
        const props = `className${entries.length > 1 ? ', variant' : ''}${d.hasLabel ? ', label' : ''}`;
        const types = `className: string${
          useVariant ? `; variant?: ${entries.map(([key]) => literal(key)).join(' | ')}` : ''
        }${d.hasLabel ? '; label?: string' : ''}`;
        const branches = entries
          .slice(1)
          .map(([v, body]) => `  if (variant === ${literal(v)}) return (\n${indent(body)}\n  )\n`)
          .join('');
        return `${inline ? '' : 'export '}function ${d.name}({ ${props} }: { ${types} }) {\n${
          branches
        }  return (\n${indent(entries[0][1])}\n  )\n}`;
      })
      .join('\n\n');
    const styles = "import styles from './Design.module.css'\n";
    return {
      names,
      source: (modules && !inline && source.includes('styles.') ? `${styles}\n` : '') + source,
      imports: !inline && names.length ? `import { ${names.join(', ')} } from './Components'\n` : ''
    };
  }
  return { call, finish };
}
