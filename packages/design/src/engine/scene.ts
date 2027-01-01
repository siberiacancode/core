import type {
  Node as FigmaNode,
  GetFileResponse,
  GetLocalVariablesResponse,
  GradientPaint,
  ImagePaint,
  Rectangle,
  RGBA,
  StrokeWeights
} from '@figma/rest-api-spec';

import type { Animation } from './animations.ts';
import type { Issue } from './validate.ts';

import { createPluginResolver } from '../plugins/index.ts';
import { createVariantAnimator } from './animations.ts';
import { measureHugText } from './fonts.ts';
import { layoutInstance, move } from './layout.ts';

export type { GetFileResponse, GetLocalVariablesResponse };
export interface Point {
  x: number;
  y: number;
}
export type Box = Rectangle;
export interface Alias {
  id: string;
  type: 'VARIABLE_ALIAS';
}
type Value = boolean | number | string | Alias | RGBA;
export interface Variables {
  variableCollections: Record<
    string,
    { id: string; name: string; defaultModeId: string; modes: { modeId: string; name: string }[] }
  >;
  variables: Record<
    string,
    {
      id: string;
      name: string;
      variableCollectionId: string;
      resolvedType: string;
      valuesByMode: Record<string, Value>;
    }
  >;
}
interface Paint {
  blendMode?: ImagePaint['blendMode'];
  boundVariables?: { color?: Alias };
  color?: RGBA;
  gradientHandlePositions?: GradientPaint['gradientHandlePositions'];
  gradientStops?: GradientPaint['gradientStops'];
  imageRef?: string;
  imageTransform?: ImagePaint['imageTransform'];
  opacity?: number;
  scaleMode?: ImagePaint['scaleMode'];
  scalingFactor?: number;
  type: string;
  visible?: boolean;
}
export interface Layer {
  absoluteBoundingBox?: Box | null;
  boundVariables?: Record<string, Alias | Alias[]>;
  characters?: string;
  characterStyleOverrides?: number[];
  children?: Layer[];
  clipsContent?: boolean;
  componentId?: string;
  componentProperties?: Record<string, { value: boolean | string; type: string }>;
  componentPropertyReferences?: Record<string, string>;
  cornerRadius?: number;
  counterAxisAlignItems?: string;
  counterAxisSizingMode?: string;
  effects?: {
    type: string;
    visible?: boolean;
    color?: RGBA;
    offset?: Point;
    radius?: number;
    spread?: number;
  }[];
  explicitVariableModes?: Record<string, string>;
  fillGeometry?: { path: string; windingRule: string }[];
  fills?: Paint[];
  id: string;
  imageKey?: string;
  individualStrokeWeights?: StrokeWeights;
  interactions?: {
    trigger: { type: string; timeout?: number } | null;
    actions?: {
      transition?: { type: string; duration?: number; easing?: { type: string } } | null;
      navigation?: string;
      destinationId?: string | null;
    }[];
  }[];
  itemSpacing?: number;
  layoutAlign?: 'CENTER' | 'INHERIT' | 'MAX' | 'MIN' | 'STRETCH';
  layoutGrow?: 0 | 1;
  layoutMode?: string;
  layoutPositioning?: string;
  layoutSizingHorizontal?: string;
  layoutSizingVertical?: string;
  layoutWrap?: 'NO_WRAP' | 'WRAP';
  maxHeight?: number;
  maxWidth?: number;
  minHeight?: number;
  minWidth?: number;
  name: string;
  opacity?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  paddingRight?: number;
  paddingTop?: number;
  pathOffset?: Point;
  primaryAxisAlignItems?: string;
  primaryAxisSizingMode?: string;
  radialGradient?: { x: number; y: number; radius: number; stops: [number, string][] };
  rectangleCornerRadii?: number[];
  rotation?: number;
  sharedPluginData?: Record<string, Record<string, string>>;
  strokeAlign?: 'CENTER' | 'INSIDE' | 'OUTSIDE';
  strokeGeometry?: { path: string }[];
  strokes?: Paint[];
  strokeWeight?: number;
  style?: {
    textAutoResize?: string;
    textDecoration?: string;
    textCase?: string;
    textAlignVertical?: string;
    fontSize?: number;
    italic?: boolean;
    fontStyle?: string;
    fontWeight?: number;
    fontFamily?: string;
    letterSpacing?: number;
    lineHeightPx?: number;
    textAlignHorizontal?: string;
  };
  styleOverrideTable?: Record<
    string,
    Layer['style'] & { fills?: Paint[]; lineHeightPercentFontSize?: number }
  >;
  styles?: Record<string, string>;
  type: FigmaNode['type'];
  visible?: boolean;
}
export interface FileData {
  document: Layer;
  images?: Record<string, string>;
  name: string;
  styles?: Record<string, { name: string; styleType?: string; description?: string }>;
}
export type Modes = Record<string, string>;
export function resolveVariable(meta: Variables, id: string, modes: Modes = {}) {
  const seen = new Set<string>();
  while (true) {
    if (seen.has(id)) throw new Error(`Circular variable ${id}`);
    seen.add(id);
    const v = meta.variables[id];
    const c = v && meta.variableCollections[v.variableCollectionId];
    if (!c) throw new Error(`Missing variable or collection ${id}`);
    const value: Value = v.valuesByMode[modes[c.id] ?? c.defaultModeId];
    if (value == null) throw new Error(`Missing mode for ${v.name}`);
    if (typeof value === 'object' && 'id' in value) {
      id = value.id;
      continue;
    }
    return value;
  }
}
export function hex(c: RGBA, alpha = 1) {
  const bytes = [c.r, c.g, c.b, (c.a ?? 1) * alpha].map((n) =>
    Math.round(Math.max(0, Math.min(1, n)) * 255)
      .toString(16)
      .padStart(2, '0')
  );
  return `#${bytes
    .slice(0, bytes[3] === 'ff' ? 3 : 4)
    .join('')
    .toUpperCase()}`;
}
export interface SceneNode {
  animation?: Animation;
  bindings: Record<string, string>;
  box: Box;
  children: SceneNode[];
  component?: { id: string; name: string; variant?: string; label?: string };
  fill?: string;
  id: string;
  imageUrl?: string;
  parent?: SceneNode;
  source: Layer;
  states?: Partial<Record<'active' | 'hover', Layer>>;
  stroke?: string;
  strokeImageUrl?: string;
}
export function bounds(nodes: SceneNode[]): Box {
  if (!nodes.length) return { x: 0, y: 0, width: 1, height: 1 };
  const x = Math.min(...nodes.map((n) => n.box.x));
  const y = Math.min(...nodes.map((n) => n.box.y));
  return {
    x,
    y,
    width: Math.max(...nodes.map((n) => n.box.x + n.box.width)) - x,
    height: Math.max(...nodes.map((n) => n.box.y + n.box.height)) - y
  };
}
// A document owns its definitions. A page only owns the instances rendered on it.
export const createDesignProject = (file: FileData, meta: Variables) => {
  const images = new Map(Object.entries(file.images ?? {}));
  const index = new Map<string, Layer>();
  const animateVariants = createVariantAnimator(index);
  const resolvePlugins = createPluginResolver();
  const sets = new Map<string, Layer>();
  const componentPages = new Map<string, string>();
  function collect(n: Layer, pageId?: string) {
    if (n.type === 'CANVAS') pageId = n.id;
    if (pageId && n.type === 'COMPONENT') componentPages.set(n.id, pageId);
    if (n.type === 'COMPONENT_SET') for (const c of n.children ?? []) sets.set(c.id, n);
    if (!n.id || index.has(n.id)) throw new Error(`Missing or duplicate id ${n.id}`);
    index.set(n.id, n);
    n.children?.forEach((child) => collect(child, pageId));
  }
  collect(file.document);
  const pages = file.document.children?.filter((n) => n.type === 'CANVAS') ?? [];
  const pageScene = (
    pageId: string,
    selection: Modes = {},
    toggledVisibility?: ReadonlySet<string>
  ) => {
    const byId = new Map<string, SceneNode>();
    const warnings = new Set<string>();
    const pluginIssues = new Map<string, Issue>();
    const page = index.get(pageId);
    if (page?.type !== 'CANVAS') throw new Error('Page not found');
    function visit(
      raw: Layer,
      modes: Modes,
      parent?: SceneNode,
      chain: string[] = [],
      prefix = '',
      props: Layer['componentProperties'] = {},
      offset: Point = { x: 0, y: 0 }
    ): SceneNode {
      if (byId.size > 50000) throw new Error('Scene exceeds 50,000 layers');
      const master =
        raw.type === 'INSTANCE' && raw.componentId ? index.get(raw.componentId) : undefined;
      const s =
        master && !raw.children?.length
          ? {
              ...master,
              ...raw,
              children: raw.children,
              absoluteBoundingBox: raw.absoluteBoundingBox ?? master.absoluteBoundingBox
            }
          : { ...raw };
      const id = prefix + raw.id;
      modes = { ...modes, ...s.explicitVariableModes };
      for (const [key, ref] of Object.entries(s.componentPropertyReferences ?? {})) {
        const v = props[ref]?.value;
        if (key === 'characters' && typeof v === 'string') s.characters = v;
        if (key === 'visible' && typeof v === 'boolean') s.visible = v;
      }
      const b = s.absoluteBoundingBox;
      const box = {
        x: (b?.x ?? 0) + offset.x,
        y: (b?.y ?? 0) + offset.y,
        width: b?.width ?? 0,
        height: b?.height ?? 0
      };
      const bindings: Record<string, string> = {};
      function read(key: string, alias?: Alias) {
        if (!alias) return;
        bindings[key] = alias.id;
        try {
          return resolveVariable(meta, alias.id, modes);
        } catch (e) {
          warnings.add(String(e));
        }
      }
      for (const [key, ref] of Object.entries(s.boundVariables ?? {})) {
        const v = read(key, Array.isArray(ref) ? ref[0] : ref);
        if (
          typeof v === 'number' &&
          [
            'cornerRadius',
            'itemSpacing',
            'opacity',
            'paddingBottom',
            'paddingLeft',
            'paddingRight',
            'paddingTop',
            'strokeWeight'
          ].includes(key)
        )
          Object.assign(s, { [key]: v });
        if (typeof v === 'number' && (key === 'width' || key === 'height')) box[key] = v;
        if (key === 'characters' && typeof v === 'string') s.characters = v;
        if (key === 'visible' && typeof v === 'boolean') s.visible = v;
      }
      if (toggledVisibility?.has(id)) s.visible = s.visible === false;
      if (!b && s.type === 'TEXT') measureHugText(s, box);
      const imageKey =
        s.imageKey ?? s.fills?.find((p) => p.visible !== false && p.type === 'IMAGE')?.imageRef;
      const strokeKey = s.strokes?.find((p) => p.visible !== false && p.type === 'IMAGE')?.imageRef;
      const imageUrl = imageKey ? images.get(imageKey) : undefined;
      const strokeImageUrl = strokeKey ? images.get(strokeKey) : undefined;
      function paint(key: 'fills' | 'strokes') {
        const p = s[key]?.find((p) => p.visible !== false);
        if (!p) return;
        if (p.type === 'IMAGE') return;
        if (
          (key === 'fills' || (s.type !== 'VECTOR' && s.type !== 'TEXT')) &&
          ['GRADIENT_ANGULAR', 'GRADIENT_LINEAR', 'GRADIENT_RADIAL'].includes(p.type) &&
          p.gradientHandlePositions?.length === 3 &&
          p.gradientStops?.length
        ) {
          const gradientStops = p.gradientStops.map((stop) => {
            const color = read(key, stop.boundVariables?.color);
            return typeof color === 'object' ? { ...stop, color } : stop;
          });
          s[key] = s[key]?.map((fill) => (fill === p ? { ...fill, gradientStops } : fill));
          return;
        }
        if (p.type !== 'SOLID') {
          warnings.add(`Unsupported paint ${p.type}`);
          return;
        }
        const bound = s.boundVariables?.[key];
        const v = read(key, p.boundVariables?.color ?? (Array.isArray(bound) ? bound[0] : bound));
        const color = typeof v === 'object' ? v : p.color;
        return color ? hex(color, p.opacity) : undefined;
      }
      const n: SceneNode = {
        imageUrl,
        strokeImageUrl,
        id,
        source: s,
        box,
        children: [],
        parent,
        bindings,
        fill: paint('fills'),
        stroke: paint('strokes')
      };
      // A variant is opt-in. Never infer interactions from names or colours.
      const definition = s.type === 'COMPONENT' ? s : master;
      if (definition?.type === 'COMPONENT') {
        const set = sets.get(definition.id);
        const props = s.componentProperties ?? {};
        const variant = Object.values(props).find((v) => v.type === 'VARIANT')?.value;
        const label = Object.entries(props).find(
          ([key, p]) => key.split('#')[0] === 'Label' && p.type === 'TEXT'
        )?.[1].value;
        n.component = {
          id: set?.id ?? definition.id,
          name: set?.name ?? definition.name,
          variant:
            typeof variant === 'string'
              ? variant
              : set
                ? definition.name.replace(/^Variant=/, '')
                : undefined,
          label: typeof label === 'string' ? label : undefined
        };
      }
      for (const interaction of s.interactions ?? master?.interactions ?? []) {
        const trigger = interaction.trigger?.type;
        if (trigger !== 'ON_HOVER' && trigger !== 'ON_PRESS') continue;
        const dest = interaction.actions?.find((a) => a.navigation === 'CHANGE_TO')?.destinationId;
        const variant = dest && index.get(dest);
        if (variant && variant.type === 'COMPONENT') {
          n.states ??= {};
          n.states[trigger === 'ON_HOVER' ? 'hover' : 'active'] = variant;
        }
      }
      byId.set(id, n);
      let children = s.children;
      if (s.type === 'INSTANCE') {
        props = s.componentProperties ?? {};
        if (!children?.length && s.componentId) {
          if (chain.includes(s.componentId)) throw new Error(`Circular component ${s.componentId}`);
          if (!master) warnings.add(`Missing component ${s.componentId}`);
          children = master?.children;
          prefix = `${id};`;
          chain = [...chain, s.componentId];
          offset = {
            x: box.x - (master?.absoluteBoundingBox?.x ?? 0),
            y: box.y - (master?.absoluteBoundingBox?.y ?? 0)
          };
        }
      }
      n.children = (children ?? []).map((child) =>
        visit(child, modes, n, chain, prefix, props, offset)
      );
      if (!b && n.children.length) Object.assign(box, bounds(n.children));
      if (s.type === 'VECTOR' && !s.fillGeometry && !s.strokeGeometry)
        warnings.add('Export vector paths with geometry=paths');
      // Explicit REST children already have final bounds. Inherited children use master geometry.
      const original = master?.absoluteBoundingBox;
      const resized =
        master &&
        !raw.children?.length &&
        (box.width !== original?.width || box.height !== original?.height);
      if (!b && ['HORIZONTAL', 'VERTICAL'].includes(s.layoutMode ?? '')) layout(n);
      else if (resized) layoutInstance(n);
      resolvePlugins(n, raw, master, pluginIssues);
      if (definition?.interactions?.some((i) => i.trigger?.type === 'AFTER_TIMEOUT'))
        animateVariants(n, definition);
      return n;
    }
    const roots = (page.children ?? []).map((n) =>
      visit(n, { ...selection, ...page.explicitVariableModes })
    );
    const issues: Issue[] = [...warnings].map((message) => ({
      severity: 'warning',
      path: 'document',
      nodeId: page.id,
      message
    }));
    issues.push(...pluginIssues.values());
    return {
      roots,
      byId,
      issues,
      warnings: issues.map((issue) => issue.message),
      box: bounds(roots)
    };
  };
  return { pages, pageScene, componentPages, variables: meta };
};
export const buildScene = (
  file: FileData,
  meta: Variables,
  pageId: string,
  selection: Modes = {}
) => createDesignProject(file, meta).pageScene(pageId, selection);
export type Scene = ReturnType<typeof buildScene>;
// REST exports already contain computed bounds. Only lay out unsized local stacks.
function layout(n: SceneNode) {
  const s = n.source;
  const h = s.layoutMode === 'HORIZONTAL';
  const items = n.children.filter(
    (c) => c.source.visible !== false && c.source.layoutPositioning !== 'ABSOLUTE'
  );
  const left = s.paddingLeft ?? 0;
  const top = s.paddingTop ?? 0;
  const gap = s.itemSpacing ?? 0;
  let cursor = 0;
  let cross = 0;
  for (const item of items) {
    move(
      item,
      n.box.x + left + (h ? cursor : 0) - item.box.x,
      n.box.y + top + (h ? 0 : cursor) - item.box.y
    );
    cursor += (h ? item.box.width : item.box.height) + gap;
    cross = Math.max(cross, h ? item.box.height : item.box.width);
  }
  cursor = Math.max(0, cursor - gap);
  n.box.width = left + (h ? cursor : cross) + (s.paddingRight ?? 0);
  n.box.height = top + (h ? cross : cursor) + (s.paddingBottom ?? 0);
}
export function contains(b: Box, p: Point) {
  return p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height;
}
export function hitTest(
  nodes: SceneNode[],
  point: Point,
  testShape?: (node: SceneNode, p: Point) => boolean
): SceneNode | undefined {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    if (n.source.visible === false) continue;
    const inside = contains(n.box, point) && (!testShape || testShape(n, point));
    if (inside || !n.source.clipsContent) {
      const nested = hitTest(n.children, point, testShape);
      if (nested) return nested;
    }
    if (inside) return n;
  }
}
export type Camera = Point & { zoom: number };
export const world = (p: Point, c: Camera) => ({
  x: (p.x - c.x) / c.zoom,
  y: (p.y - c.y) / c.zoom
});
export const screen = (p: Point, c: Camera) => ({ x: p.x * c.zoom + c.x, y: p.y * c.zoom + c.y });
export function zoomAt(c: Camera, p: Point, factor: number) {
  const zoom = Math.max(0.02, Math.min(12, c.zoom * factor));
  const a = world(p, c);
  return { x: p.x - a.x * zoom, y: p.y - a.y * zoom, zoom };
}
