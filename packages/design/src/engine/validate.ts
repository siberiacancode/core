import { z } from 'zod';

import type { Layer, Variables } from './scene.ts';

import { imageFillsSchema, localImage } from './images.ts';
import { readDocument } from './import.ts';
import { createDesignProject, resolveVariable } from './scene.ts';

export interface Issue {
  message: string;
  nodeId?: string;
  path: string;
  plugin?: string;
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
      blendMode: z.string().min(1).optional(),
      scalingFactor: z.number().positive().optional(),
      imageTransform: z.array(z.array(z.number()).length(3)).length(2).optional(),
      gradientHandlePositions: z
        .array(z.object({ x: z.number(), y: z.number() }))
        .length(3)
        .optional(),
      gradientStops: z
        .array(z.object({ position: unit, color: rgba }))
        .min(1)
        .optional(),
      imageRef: z.string().min(1).optional(),
      scaleMode: z.enum(['FILL', 'FIT', 'TILE', 'STRETCH']).optional(),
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
  individualStrokeWeights: z.object({ top: pos, right: pos, bottom: pos, left: pos }).optional(),
  characterStyleOverrides: z.array(z.number().int().nonnegative()).optional(),
  styleOverrideTable: z
    .record(
      z.string(),
      z.object({
        fontFamily: z.string().optional(),
        italic: z.boolean().optional(),
        fontStyle: z.string().optional(),
        fills: paints.optional()
      })
    )
    .optional(),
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
  rotation: z.number().optional(),
  interactions: z
    .array(
      z.object({
        trigger: z
          .object({ type: z.string(), timeout: z.number().nonnegative().optional() })
          .nullish(),
        actions: z
          .array(
            z.object({
              type: z.string(),
              transition: z
                .object({
                  type: z.string(),
                  duration: z.number().nonnegative().optional(),
                  easing: z.object({ type: z.string() }).optional()
                })
                .nullish()
            })
          )
          .optional()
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
      italic: z.boolean().optional(),
      fontStyle: z.string().optional(),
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
  variables: unknown = { variables: {}, variableCollections: {} },
  imageFills?: unknown,
  { validateScenes = true } = {}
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
  const response = imageFillsSchema.optional().safeParse(imageFills);
  if (!response.success) {
    for (const e of response.error.issues) add(['images.json', ...e.path].join('.'), e.message);
  }
  const images = response.data?.meta.images;
  function checkImage(ref: string, path: string, id: string) {
    if (!response.success) return;
    if (!Object.hasOwn(images ?? {}, ref) && !Object.hasOwn(input.images ?? {}, ref))
      add(path, 'Image missing from images map', id, 'warning');
    else if (images?.[ref]?.startsWith('https://'))
      add(path, 'Run core-design images to download this remote image', id, 'warning');
  }
  const paths = new Map<string, string>();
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
    if (layer.sharedPluginData) paths.set(id, path);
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
    if (layer.imageKey) checkImage(layer.imageKey, `${path}.imageKey`, id);
    for (const key of ['fills', 'strokes'] as const) {
      layer[key]?.forEach((paint, index) => {
        if (paint.type !== 'IMAGE') return;
        const prefix = `${path}.${key}[${index}]`;
        if (paint.imageRef) {
          if (!paint.scaleMode) add(`${prefix}.scaleMode`, 'IMAGE requires scaleMode', id);
          if (!paint.blendMode) add(`${prefix}.blendMode`, 'IMAGE requires blendMode', id);
        }
        const field = `${prefix}.imageRef`;
        if (paint.imageRef) checkImage(paint.imageRef, field, id);
        else if (!(key === 'fills' && layer.imageKey)) add(field, 'IMAGE requires imageRef', id);
      });
    }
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
    add('images', 'Expected a map of image paths');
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
      if (
        file.images &&
        Object.values(file.images).some(
          (path) => typeof path !== 'string' || !localImage.test(path)
        )
      )
        throw new Error('Expected relative image file paths');
      if (images) file.images = { ...file.images, ...images };
      if (!validateScenes) return { valid: true as const, issues, file, meta };
      const project = createDesignProject(file, meta);
      const reported = new Set<string>();
      for (const page of project.pages) {
        const scene = project.pageScene(page.id);
        for (const issue of scene.issues) {
          const prefix = issue.plugin && issue.nodeId && paths.get(issue.nodeId);
          if (!prefix) issues.push(issue);
          else {
            const path = `${prefix}.${issue.path}`;
            if (!reported.has(path)) issues.push({ ...issue, path });
            reported.add(path);
          }
        }
      }
      return { valid: true as const, issues, file, meta };
    } catch (e) {
      add('$', String(e));
    }
  }
  return { valid: false as const, issues };
}
