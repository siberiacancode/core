import type { SceneNode } from '@/index';

import { gradient } from '@/engine/paints';

export function cssForLayer(n: SceneNode) {
  const s = n.source;
  const t = s.style;
  const px = (v?: number) => (v === undefined ? undefined : `${Math.round(v * 100) / 100}px`);
  const weights = s.individualStrokeWeights;
  const css = {
    width: px(n.box.width),
    height: px(n.box.height),
    [s.type === 'TEXT' ? 'color' : 'background']: n.fill ?? gradient(s, n.box),
    'border-radius': s.type === 'ELLIPSE' ? '50%' : px(s.cornerRadius),
    border: n.stroke ? [px(s.strokeWeight ?? 1), 'solid', n.stroke].join(' ') : undefined,
    'border-width':
      n.stroke && weights
        ? [weights.top, weights.right, weights.bottom, weights.left].map(px).join(' ')
        : undefined,
    'font-family': t?.fontFamily ? JSON.stringify(t.fontFamily) : undefined,
    'font-size': px(t?.fontSize),
    'font-weight': t?.fontWeight,
    'line-height': px(t?.lineHeightPx),
    'letter-spacing': px(t?.letterSpacing),
    opacity: s.opacity,
    ...(['HORIZONTAL', 'VERTICAL'].includes(s.layoutMode ?? '')
      ? {
          display: 'flex',
          'flex-direction': s.layoutMode === 'VERTICAL' ? 'column' : 'row',
          gap: s.itemSpacing != null && s.itemSpacing >= 0 ? px(s.itemSpacing) : undefined,
          padding: [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft]
            .map((v) => px(v ?? 0))
            .join(' ')
        }
      : {})
  };
  return Object.entries(css)
    .filter(([, v]) => v != null)
    .map(([k, v]) => `${k}: ${v};`)
    .join('\n');
}
export function copyData(nodes: SceneNode[], kind: 'css' | 'json' | 'name' | 'text') {
  if (kind === 'json')
    return JSON.stringify(
      nodes.length === 1 ? nodes[0].source : nodes.map((n) => n.source),
      null,
      2
    );
  if (kind === 'css')
    return nodes
      .map((n) =>
        nodes.length === 1
          ? cssForLayer(n)
          : `/* ${n.source.name.replaceAll('*/', '* /')} */\n${cssForLayer(n)}`
      )
      .join('\n\n');
  return nodes.map((n) => (kind === 'name' ? n.source.name : n.source.characters)).join('\n');
}
