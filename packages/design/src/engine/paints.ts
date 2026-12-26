import type { Box, Layer } from './scene.ts';

import { hex } from './scene.ts';

const round = (v: number) => Number(v.toFixed(5));
const percent = (v: number) => `${round(v * 100)}%`;

export function gradient(layer: Layer, box: Box) {
  const paint = layer.fills?.find((p) => p.visible !== false);
  if (!paint?.gradientStops?.length || !paint.gradientHandlePositions) return;
  const [start, end, side] = paint.gradientHandlePositions;
  if (!start || !end || !side) return;
  const { width, height } = box;
  const dx = (end.x - start.x) * width;
  const dy = (end.y - start.y) * height;
  const length = Math.hypot(dx, dy);
  if (!length) return;
  const angle = round((Math.atan2(dx, -dy) * 180) / Math.PI);
  const center = `${percent(start.x)} ${percent(start.y)}`;
  const stops = (offset = 0, scale = 1) =>
    paint
      .gradientStops!.map(
        (stop) => `${hex(stop.color, paint.opacity)} ${percent(offset + scale * stop.position)}`
      )
      .join(', ');
  if (paint.type === 'GRADIENT_LINEAR') {
    // CSS spans the box's projection onto the axis. Figma stops span the two handles.
    const span = Math.abs(dx) * width + Math.abs(dy) * height;
    const offset = 0.5 + ((start.x - 0.5) * width * dx + (start.y - 0.5) * height * dy) / span;
    return `linear-gradient(${angle}deg, ${stops(offset, (length * length) / span)})`;
  }
  if (paint.type === 'GRADIENT_ANGULAR')
    return `conic-gradient(from ${angle}deg at ${center}, ${stops()})`;
  if (paint.type === 'GRADIENT_RADIAL') {
    const radius = Math.hypot((side.x - start.x) * width, (side.y - start.y) * height);
    const [rx, ry] = Math.abs(dx) >= Math.abs(dy) ? [length, radius] : [radius, length];
    return `radial-gradient(ellipse ${round(rx)}px ${round(ry)}px at ${center}, ${stops()})`;
  }
}

// Figma maps normalized layer coordinates to source pixels. CSS positions the image in the layer.
export function stretchMatrix(matrix: number[][], box: Box) {
  const [[a, c, x], [b, d, y]] = matrix;
  const det = a * d - b * c;
  if (!det || !box.width || !box.height) return;
  const values = [
    d,
    (-b * box.height) / box.width,
    (-c * box.width) / box.height,
    a,
    (c * y - d * x) * box.width,
    (b * x - a * y) * box.height
  ];
  return `matrix(${values.map((v) => round(v / det)).join(',')})`;
}
