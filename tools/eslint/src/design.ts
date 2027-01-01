import type { Linter, Rule } from 'eslint';

interface Layer {
  characters?: string;
  children?: Layer[];
  componentId?: string;
  componentPropertyReferences?: { visible?: string };
  id?: string;
  name?: string;
  overrides?: ({ id?: string; overriddenFields: string[] } | null)[];
  type?: string;
  visible?: boolean;
}

interface Table {
  component: string;
  id: string;
  labels: string[];
  singleMaster: boolean;
}

interface Issue {
  detail: string;
  instance: string;
}

type Check = 'instance-structure' | 'valid-component-reference' | 'valid-instance-overrides';
type Issues = Record<Check, Issue[]>;

const collectIds = (layer: Layer, ids: Set<string>) => {
  if (layer.id) ids.add(layer.id);
  for (const child of layer.children ?? []) collectIds(child, ids);
};

const geometry = new Set([
  'VECTOR',
  'ELLIPSE',
  'LINE',
  'RECTANGLE',
  'STAR',
  'REGULAR_POLYGON',
  'BOOLEAN_OPERATION'
]);

const checkStructure = (
  master: Layer,
  instance: Layer,
  report: (path: string) => void,
  path = ''
) => {
  const available = [...(instance.children ?? [])];
  const required = (master.children ?? []).filter((child, index, siblings) => {
    if (
      child.visible === false ||
      child.componentPropertyReferences?.visible ||
      geometry.has(child.type ?? '')
    )
      return false;
    // A row of identical instances can have a variable number of items.
    return (
      child.type !== 'INSTANCE' ||
      siblings.findIndex(
        (other) =>
          other.visible !== false &&
          !other.componentPropertyReferences?.visible &&
          other.type === child.type &&
          other.name === child.name
      ) === index
    );
  });
  // Reserve exact matches before pairing renamed responsive containers.
  const pairs = required.map((child) => {
    const index = available.findIndex(
      (item) => item.type === child.type && item.name === child.name
    );
    return { child, match: index < 0 ? undefined : available.splice(index, 1)[0] };
  });
  for (const { child, match } of pairs) {
    const index = available.findIndex(
      (item) =>
        item.type === child.type &&
        (child.type === 'FRAME' ||
          child.type === 'TEXT' ||
          item.id?.endsWith(`;${child.id}`) ||
          child.name === undefined)
    );
    const actual = match ?? (index < 0 ? undefined : available.splice(index, 1)[0]);
    const label = path + (child.name ?? child.type);
    if (!actual) {
      report(`${label} (${child.id})`);
    } else if (actual.visible !== false && child.type !== 'INSTANCE') {
      checkStructure(child, actual, report, `${label} / `);
    }
  }
};

const instanceRule = (check: Check, message: string): Rule.RuleModule => ({
  meta: {
    type: 'problem',
    schema: [],
    messages: { invalid: `{{instance}} ${message} {{detail}}` }
  },
  create(context) {
    return {
      Program(node) {
        const [issues] = JSON.parse(context.sourceCode.text) as [Issues];
        for (const { instance, detail } of issues[check]) {
          context.report({ node, messageId: 'invalid', data: { instance, detail } });
        }
      }
    };
  }
});

// Only send compact diagnostics and table metadata to ESLint. A full export can contain millions of JSON tokens.
const extractDesign = (text: string) => {
  const { document, components = {} } = JSON.parse(text) as {
    components?: Record<string, { componentSetId?: string; remote?: boolean }>;
    document?: Layer;
  };
  const tables: Table[] = [];
  const mastersById = new Map<string, Layer>();
  const instances: { layer: Layer; page: string }[] = [];
  const issues: Issues = {
    'valid-component-reference': [],
    'instance-structure': [],
    'valid-instance-overrides': []
  };
  const visit = (layer: Layer, parent?: Layer, component?: string, page = '') => {
    if (layer.type === 'CANVAS') page = layer.name ?? '';
    if (layer.type === 'COMPONENT' && layer.id) mastersById.set(layer.id, layer);
    if (layer.type === 'INSTANCE') instances.push({ layer, page });
    if (
      parent?.name === 'CardContent' &&
      layer.type === 'FRAME' &&
      (layer.name === 'Variants' || layer.name === 'Table')
    ) {
      const labels = (layer.children ?? [])
        .filter((child) => child.type === 'TEXT')
        .map((child) => child.characters?.trim() ?? '');
      const masters = new Set<string>();
      for (const cell of layer.children ?? []) {
        for (const item of cell.children ?? []) {
          if (item.type === 'INSTANCE' && item.componentId) masters.add(item.componentId);
        }
      }
      const [master] = masters;
      const singleMaster =
        masters.size === 1 &&
        Object.hasOwn(components, master) &&
        !components[master].componentSetId;
      tables.push({ component: component ?? layer.name, id: layer.id ?? '', labels, singleMaster });
    }
    const title = layer.name?.startsWith('UI kit · ') ? layer.name : component;
    for (const child of layer.children ?? []) visit(child, layer, title, page);
  };
  if (document) visit(document);
  for (const { layer, page } of instances) {
    const instance = [page, layer.name ?? 'Instance', `(${layer.id})`].filter(Boolean).join(' ');
    const id = layer.componentId;
    const master = id && mastersById.get(id);
    if (!master && (!id || !Object.hasOwn(components, id) || components[id].remote === false)) {
      issues['valid-component-reference'].push({ instance, detail: id ?? '(missing)' });
    }
    if (master && layer.visible !== false) {
      checkStructure(master, layer, (detail) =>
        issues['instance-structure'].push({ instance, detail })
      );
    }
    if (layer.overrides?.length) {
      const ids = new Set<string>();
      collectIds(layer, ids);
      for (const override of layer.overrides) {
        if (
          !override?.id ||
          !ids.has(override.id) ||
          !Array.isArray(override.overriddenFields) ||
          !override.overriddenFields.length ||
          override.overriddenFields.some(
            (field) =>
              typeof field !== 'string' ||
              !field.trim() ||
              ['children', 'id', 'type'].includes(field)
          )
        ) {
          issues['valid-instance-overrides'].push({
            instance,
            detail: override?.id ?? '(missing)'
          });
        }
      }
    }
  }
  return [issues, tables];
};

const componentFormat: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      examples:
        '{{component}} ({{id}}) has one master without variants. Use one Default column instead of example labels ({{labels}}).',
      device:
        '{{component}} ({{id}}) has device labels ({{labels}}) in the variants table. Move device examples to Responsive and use Default for a single variant.'
    }
  },
  create(context) {
    return {
      Program(node) {
        const [, tables] = JSON.parse(context.sourceCode.text) as [Issues, Table[]];
        for (const { component, id, labels, singleMaster } of tables) {
          const devices = labels.filter((label) => /^(?:desktop|mobile)$/i.test(label));
          if (devices.length) {
            context.report({
              node,
              messageId: 'device',
              data: { component, id, labels: devices.join(', ') }
            });
            continue;
          }
          if (singleMaster) {
            const columns = labels.filter((label) => !/^(?:light|dark)$/i.test(label));
            if (columns.length !== 1 || columns[0] !== 'Default') {
              context.report({
                node,
                messageId: 'examples',
                data: { component, id, labels: columns.join(', ') || 'none' }
              });
            }
          }
        }
      }
    };
  }
};

export const designConfig: Linter.Config = {
  name: 'siberiacancode/design',
  files: ['design/document.json'],
  processor: {
    meta: { name: 'siberiacancode-design', version: '1.0.0' },
    preprocess: (text) => [JSON.stringify(extractDesign(text))],
    postprocess: (messages) =>
      messages
        .flat()
        .filter((message) => message.fatal || message.ruleId?.startsWith('siberiacancode-design/'))
  },
  plugins: {
    'siberiacancode-design': {
      rules: {
        'component-format': componentFormat,
        'valid-component-reference': instanceRule(
          'valid-component-reference',
          'has unknown component'
        ),
        'instance-structure': instanceRule('instance-structure', 'is missing'),
        'valid-instance-overrides': instanceRule(
          'valid-instance-overrides',
          'has invalid override for'
        )
      }
    }
  },
  rules: {
    'siberiacancode-design/component-format': 'error',
    'siberiacancode-design/valid-component-reference': 'error',
    'siberiacancode-design/instance-structure': 'warn',
    'siberiacancode-design/valid-instance-overrides': 'warn'
  }
};
