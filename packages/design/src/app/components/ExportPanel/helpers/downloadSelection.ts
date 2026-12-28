import type { SceneNode } from '@/index';

import { rasterSelection } from '@/index';

export async function downloadSelection(nodes: SceneNode[], scale: number, format: 'jpeg' | 'png') {
  const name = nodes.length === 1 ? nodes[0].source.name : 'Selection';
  const blob = await rasterSelection(nodes, scale, format);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name.replace(/[\\/:*?"<>|]/g, '-') || 'Selection'}@${scale}x.${format}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
