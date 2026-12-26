import { z } from 'zod';

import type { Layer, Variables } from './scene.ts';

import { readDocument } from './import.ts';
import { createDesignProject, resolveVariable } from './scene.ts';

export interface Issue {
  message: string;
  nodeId?: string;
  path: string;
  severity: 'error' | 'warning';
}
const types = [
  'BOOLEAN_OPERATION',
  'COMPONENT',
  'COMPONENT_SET',
  'CONNECTOR',
  'ELLIPSE',
  'EMBED',
  'FRAME',
  'GROUP',
  'INSTANCE',
  'LINE',
  'LINK_UNFURL',
  'RECTANGLE',
  'REGULAR_POLYGON',
  'SECTION',
  'SHAPE_WITH_TEXT',
  'SLICE',
  'STAR',
  'STICKY',
  'TABLE',
  'TABLE_CELL',
  'TEXT',
  'TEXT_PATH',
  'TRANSFORM_GROUP',
  'VECTOR',
  'WASHI_TAPE',
  'WIDGET',
  'DOCUMENT',
  'CANVAS'
] as const satisfies readonly Layer['type'][];
const unit = z.number().min(0).max(1);
const pos = z.number().nonnegative();
const rgba = z.object({ r: unit, g: unit, b: unit, a: unit.optional() });
const paints = z.array(
  z
    .object({
      type: z.string(),
      color: rgba.optional(),
      opacity: unit.optional(),
      visible: z.boolean().optional()
    })
    .refine((p) => p.type !== 'SOLID' || !!p.color, 'SOLID requires color')
);
const paths = z.array(z.object({ path: z.string().min(1) }));
const sizing = z.enum(['FIXED', 'HUG', 'FILL']).optional();
const prop = z
  .object({
    type: z.enum(['TEXT', 'BOOLEAN', 'VARIANT', 'INSTANCE_SWAP']),
    value: z.union([z.string(), z.boolean()])
  })
  .refine(
    (p) => (p.type === 'BOOLEAN') === (typeof p.value === 'boolean'),
    'Wrong component property value type'
  );
const node = z.object({
  id: z.string().min(1),
  name: z.string(),
  type: z.enum(types),
  children: z.array(z.unknown()).optional(),
  visible: z.boolean().optional(),
  opacity: unit.optional(),
  absoluteBoundingBox: z
    .object({ x: z.number(), y: z.number(), width: pos, height: pos })
    .nullish(),
  layoutMode: z.enum(['NONE', 'HORIZONTAL', 'VERTICAL', 'GRID']).optional(),
  layoutSizingHorizontal: sizing,
  layoutSizingVertical: sizing,
  paddingLeft: pos.optional(),
  paddingRight: pos.optional(),
  paddingTop: pos.optional(),
  paddingBottom: pos.optional(),
  itemSpacing: z.number().optional(),
  fills: paints.optional(),
  strokes: paints.optional(),
  strokeWeight: pos.optional(),
  cornerRadius: pos.optional(),
  rectangleCornerRadii: z.array(pos).length(4).optional(),
  pathOffset: z.object({ x: z.number(), y: z.number() }).optional(),
  radialGradient: z
    .object({
      x: z.number(),
      y: z.number(),
      radius: pos,
      stops: z.array(z.tuple([unit, z.string()]))
    })
    .optional(),
  interactions: z
    .array(
      z.object({
        trigger: z.object({ type: z.string() }).nullish(),
        actions: z.array(z.object({ type: z.string() })).optional()
      })
    )
    .optional(),
  imageKey: z.string().optional(),
  componentPropertyReferences: z.record(z.string(), z.string()).optional(),
  fillGeometry: paths.optional(),
  strokeGeometry: paths.optional(),
  characters: z.string().optional(),
  componentId: z.string().min(1).optional(),
  componentProperties: z.record(z.string(), prop).optional(),
  effects: z.array(z.object({ type: z.string(), color: rgba.optional() })).optional(),
  style: z
    .object({
      fontFamily: z.string().optional(),
      fontSize: pos.optional(),
      fontWeight: z.number().optional(),
      lineHeightPx: z.number().optional(),
      letterSpacing: z.number().optional()
    })
    .optional()
});
const vars = z.object({
  variables: z.record(
    z.string(),
    z.object({
      id: z.string(),
      name: z.string(),
      variableCollectionId: z.string(),
      resolvedType: z.enum(['COLOR', 'BOOLEAN', 'FLOAT', 'STRING']),
      valuesByMode: z.record(
        z.string(),
        z.union([
          z.string(),
          z.boolean(),
          z.number(),
          rgba,
          z.object({ type: z.literal('VARIABLE_ALIAS'), id: z.string() })
        ])
      )
    })
  ),
  variableCollections: z.record(
    z.string(),
    z.object({
      id: z.string(),
      name: z.string(),
      defaultModeId: z.string(),
      modes: z.array(z.object({ modeId: z.string(), name: z.string() }))
    })
  )
});
export function validateDesign(
  data: unknown,
  variables: unknown = { variables: {}, variableCollections: {} }
) {
  const issues: Issue[] = [];
  const add = (
    path: string,
    message: string,
    nodeId?: string,
    severity: Issue['severity'] = 'error'
  ) => issues.push({ severity, path, message, nodeId });
  const meta = ((variables as { meta?: unknown })?.meta ?? variables) as Variables;
  const v = vars.safeParse(meta);
  if (!v.success)
    for (const e of v.error.issues) add(['variables', ...e.path].join('.'), e.message);
  if (v.success) {
    for (const [id, collection] of Object.entries(meta.variableCollections)) {
      const path = `variableCollections.${id}`;
      if (id !== collection.id) add(`${path}.id`, 'Collection ID must match its key');
      if (!collection.modes.some((m) => m.modeId === collection.defaultModeId))
        add(`${path}.defaultModeId`, 'Unknown default mode');
    }
    for (const [id, variable] of Object.entries(meta.variables)) {
      const path = `variables.${id}`;
      if (id !== variable.id) add(`${path}.id`, 'Variable ID must match its key');
      const collection = meta.variableCollections[variable.variableCollectionId];
      if (!collection || !Array.isArray(collection.modes)) {
        add(`${path}.variableCollectionId`, 'Unknown collection');
        continue;
      }
      for (const mode of collection.modes) {
        const key = `${path}.valuesByMode.${mode.modeId}`;
        try {
          const value = resolveVariable(meta, id, { [collection.id]: mode.modeId });
          const actual = typeof value;
          if (
            actual !==
            ({ COLOR: 'object', STRING: 'string', FLOAT: 'number', BOOLEAN: 'boolean' } as const)[
              variable.resolvedType
            ]
          )
            add(key, `Expected ${variable.resolvedType}`);
        } catch (e) {
          add(key, String(e));
        }
      }
    }
  }
  const input = data as {
    document?: Layer;
    nodes?: Record<string, { document: Layer }>;
    images?: unknown;
    name?: unknown;
  };
  const seen = new Map<string, Layer>();
  const refs: { layer: Layer; path: string }[] = [];
  function walk(layer: Layer, path: string, parent?: string, depth = 0) {
    if (depth > 256) {
      add(path, 'Nesting exceeds 256 levels');
      return;
    }
    const check = node.safeParse(layer);
    if (!check.success) {
      for (const e of check.error.issues)
        add(
          [path, ...e.path].join('.'),
          e.message,
          typeof layer?.id === 'string' ? layer.id : undefined
        );
      return;
    }
    const id = layer.id;
    if (seen.has(id)) add(`${path}.id`, 'Duplicate node ID', id);
    seen.set(id, layer);
    if (
      (parent === 'DOCUMENT' && layer.type !== 'CANVAS') ||
      (parent && parent !== 'DOCUMENT' && layer.type === 'CANVAS') ||
      (parent && layer.type === 'DOCUMENT')
    )
      add(`${path}.type`, 'Expected DOCUMENT → CANVAS → layers', id);
    if (layer.type === 'COMPONENT_SET' && layer.children?.some((c) => c?.type !== 'COMPONENT'))
      add(`${path}.children`, 'Expected component variants', id);
    if (layer.imageKey && !Object.hasOwn(input.images ?? {}, layer.imageKey))
      add(`${path}.imageKey`, 'Image missing from images map', id, 'warning');
    if (layer.type === 'TEXT' && layer.characters === undefined)
      add(`${path}.characters`, 'TEXT requires characters', id);
    if (layer.type === 'INSTANCE') {
      if (!layer.componentId) add(`${path}.componentId`, 'INSTANCE requires componentId', id);
      else refs.push({ layer, path });
    }
    if (layer.type === 'DOCUMENT' && !layer.children?.length)
      add(`${path}.children`, 'Expected at least one CANVAS', id);
    if (layer.type === 'CANVAS' && !layer.children)
      add(`${path}.children`, 'Expected an array of layers', id);
    if (!layer.absoluteBoundingBox && !['CANVAS', 'DOCUMENT'].includes(layer.type))
      add(`${path}.absoluteBoundingBox`, 'Missing exact geometry', id, 'warning');
    layer.children?.forEach((c, i) => walk(c, `${path}.children[${i}]`, layer.type, depth + 1));
  }
  if (input?.name !== undefined && typeof input.name !== 'string') add('name', 'Expected a string');
  if (
    input?.images !== undefined &&
    !z.record(z.string(), z.string()).safeParse(input.images).success
  )
    add('images', 'Expected a map of base64 images');
  if (input?.document) walk(input.document, 'document');
  else if (input?.nodes && typeof input.nodes === 'object')
    for (const [id, n] of Object.entries(input.nodes))
      if (n) walk(n.document, `nodes.${id}.document`);
  if (!seen.size && !issues.length) add('$', 'Missing document or nodes');
  for (const { layer, path } of refs) {
    const ref = seen.get(layer.componentId!);
    if (ref?.type !== 'COMPONENT')
      add(
        `${path}.componentId`,
        `Unknown component ${layer.componentId}`,
        layer.id,
        !ref && layer.children?.length ? 'warning' : 'error'
      );
  }
  if (!issues.some((i) => i.severity === 'error')) {
    try {
      const file = readDocument(data);
      const project = createDesignProject(file, meta);
      for (const page of project.pages) {
        const scene = project.pageScene(page.id);
        for (const w of scene.warnings) add('document', w, page.id, 'warning');
      }
      return { valid: true as const, issues, file, meta };
    } catch (e) {
      add('$', String(e));
    }
  }
  return { valid: false as const, issues };
}
