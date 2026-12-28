import type { Box, Point, SceneNode } from '../../../../engine/scene.ts';

export function targetAt(hit?: SceneNode, selected?: SceneNode, deeper = false) {
  if (!hit) return;
  const path: SceneNode[] = [];
  for (let n: SceneNode | undefined = hit; n; n = n.parent) path.unshift(n);
  const current = selected ? path.indexOf(selected) : -1;
  if (current >= 0) return path[Math.min(path.length - 1, Math.max(1, current + Number(deeper)))];
  const scope = selected?.parent ? path.indexOf(selected.parent) : -1;
  return path[Math.min(path.length - 1, Math.max(1, scope + 1))];
}

export function selectionRect(a: Point, b: Point): Box {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y)
  };
}
export function inRect(nodes: SceneNode[], area: Box): string[] {
  const found: string[] = [];
  function visit(n: SceneNode) {
    const b = n.box;
    if (n.source.visible === false) return;
    const full =
      b.x >= area.x &&
      b.y >= area.y &&
      b.x + b.width <= area.x + area.width &&
      b.y + b.height <= area.y + area.height;
    const overlap =
      b.x < area.x + area.width &&
      b.y < area.y + area.height &&
      b.x + b.width > area.x &&
      b.y + b.height > area.y;
    if (full || (overlap && !n.children.length && n.parent)) found.push(n.id);
    else if (overlap || !n.source.clipsContent) n.children.forEach(visit);
  }
  nodes.forEach(visit);
  return found;
}

// Compare CSS pixels so zoom does not change the tolerance for hand movement.
export function createClickSequence() {
  let last: { point: Point; time: number; id: string; selected?: string } | undefined;
  return {
    reset() {
      last = undefined;
    },
    next(hit: SceneNode | undefined, selected: SceneNode | undefined, point: Point, time: number) {
      if (!hit) {
        last = undefined;
        return;
      }
      const repeat =
        last &&
        last.id === hit.id &&
        selected?.id === last.selected &&
        time - last.time <= 500 &&
        Math.hypot(point.x - last.point.x, point.y - last.point.y) <= 6;
      const next = targetAt(hit, selected, !!repeat);
      last = { id: hit.id, point, time, selected: next?.id };
      return next;
    }
  };
}
