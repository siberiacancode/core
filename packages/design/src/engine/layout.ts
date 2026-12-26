import type { SceneNode } from './scene.ts';

type Dimension = 'height' | 'width';

function sizing(node: SceneNode, dimension: Dimension) {
  const s = node.source;
  const horizontal = dimension === 'width';
  const explicit = horizontal ? s.layoutSizingHorizontal : s.layoutSizingVertical;
  if (explicit) return explicit;
  const main = horizontal === (node.parent?.source.layoutMode === 'HORIZONTAL');
  if (main ? s.layoutGrow === 1 : s.layoutAlign === 'STRETCH') return 'FILL';
  const ownMain = horizontal === (s.layoutMode === 'HORIZONTAL');
  return (ownMain ? s.primaryAxisSizingMode : s.counterAxisSizingMode) === 'AUTO' ? 'HUG' : 'FIXED';
}

function clamp(node: SceneNode, dim: Dimension, value: number) {
  const s = node.source;
  const min = dim === 'width' ? s.minWidth : s.minHeight;
  const max = dim === 'width' ? s.maxWidth : s.maxHeight;
  return Math.max(min ?? 0, Math.min(max ?? Infinity, value));
}

function inFlow(node: SceneNode) {
  return node.source.visible !== false && node.source.layoutPositioning !== 'ABSOLUTE';
}

function stack(node: SceneNode) {
  const s = node.source;
  if (s.layoutWrap === 'WRAP') return;
  if (s.layoutMode !== 'HORIZONTAL' && s.layoutMode !== 'VERTICAL') return;
  const horizontal = s.layoutMode === 'HORIZONTAL';
  const main: Dimension = horizontal ? 'width' : 'height';
  const cross: Dimension = horizontal ? 'height' : 'width';
  const items = node.children.filter(inFlow);
  const left = s.paddingLeft ?? 0;
  const top = s.paddingTop ?? 0;
  const right = s.paddingRight ?? 0;
  const bottom = s.paddingBottom ?? 0;
  return {
    horizontal,
    main,
    cross,
    items,
    left,
    top,
    gap: s.itemSpacing ?? 0,
    mainPadding: horizontal ? left + right : top + bottom,
    crossPadding: horizontal ? top + bottom : left + right
  };
}

// Measure HUG from the leaves before assigning the available space to FILL.
function measure(node: SceneNode, root: boolean) {
  const layout = stack(node);
  if (!layout) return;
  const { items, main, cross, gap, mainPadding, crossPadding } = layout;
  let length = 0;
  let breadth = 0;
  for (const item of items) {
    measure(item, false);
    length += item.box[main];
    breadth = Math.max(breadth, item.box[cross]);
  }
  if (!root && sizing(node, main) === 'HUG')
    node.box[main] = clamp(
      node,
      main,
      mainPadding + Math.max(0, length + gap * Math.max(0, items.length - 1))
    );
  if (!root && sizing(node, cross) === 'HUG')
    node.box[cross] = clamp(node, cross, crossPadding + breadth);
}

function align(value: string | undefined, space: number) {
  if (value === 'CENTER') return space / 2;
  if (value === 'MAX') return space;
  return 0;
}

export function move(node: SceneNode, dx: number, dy: number) {
  node.box.x += dx;
  node.box.y += dy;
  for (const child of node.children) move(child, dx, dy);
}

function arrange(node: SceneNode, x: number, y: number) {
  const dx = x - node.box.x;
  const dy = y - node.box.y;
  const layout = stack(node);
  if (!layout) return move(node, dx, dy);
  node.box.x = x;
  node.box.y = y;
  for (const child of node.children) {
    if (!inFlow(child)) move(child, dx, dy);
  }
  const { main, cross, horizontal, items, left, top, mainPadding, crossPadding } = layout;
  const primary = node.source.primaryAxisAlignItems;
  const spaceBetween = primary === 'SPACE_BETWEEN' && items.length > 1;
  let gap = spaceBetween ? 0 : layout.gap;
  const intervals = Math.max(0, items.length - 1);
  let remaining = node.box[main] - mainPadding - intervals * gap;
  const available = Math.max(0, node.box[cross] - crossPadding);
  const fills: SceneNode[] = [];
  for (const item of items) {
    if (sizing(item, main) === 'FILL') fills.push(item);
    else remaining -= item.box[main];
  }
  // Redistribute free space when a FILL child reaches its minimum or maximum.
  let pending = fills;
  while (pending.length) {
    const share = remaining / pending.length;
    let used = 0;
    for (const child of pending) {
      child.box[main] = clamp(child, main, share);
      used += child.box[main];
    }
    const constrained = pending.filter((child) =>
      used > remaining ? child.box[main] > share : child.box[main] < share
    );
    if (!constrained.length) {
      remaining -= used;
      break;
    }
    const fixed = new Set(constrained);
    for (const child of fixed) remaining -= child.box[main];
    pending = pending.filter((child) => !fixed.has(child));
  }
  if (spaceBetween) gap = Math.max(0, remaining / intervals);
  let cursor = align(primary, remaining);
  for (const item of items) {
    if (sizing(item, cross) === 'FILL') item.box[cross] = clamp(item, cross, available);
    const alignment = item.source.layoutAlign;
    const offset = align(
      alignment && alignment !== 'INHERIT' ? alignment : node.source.counterAxisAlignItems,
      available - item.box[cross]
    );
    const x = node.box.x + left + (horizontal ? cursor : offset);
    const y = node.box.y + top + (horizontal ? offset : cursor);
    const original = item.source.absoluteBoundingBox;
    if (original && original.width === item.box.width && original.height === item.box.height)
      move(item, x - item.box.x, y - item.box.y);
    else arrange(item, x, y);
    cursor += item.box[main] + gap;
  }
}

export function layoutInstance(node: SceneNode) {
  measure(node, true);
  arrange(node, node.box.x, node.box.y);
}
