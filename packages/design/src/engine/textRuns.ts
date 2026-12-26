import type { Layer } from './scene.ts';

import { hex } from './scene.ts';

export function renderText(layer: Layer, encode: (text: string) => string, react: boolean) {
  const text = layer.characters ?? '';
  const ids = layer.characterStyleOverrides;
  if (!ids?.length || !layer.styleOverrideTable) return encode(text);
  let result = '';
  for (let start = 0; start < text.length;) {
    const id = ids[start] ?? 0;
    let end = start + 1;
    while (end < text.length && (ids[end] ?? 0) === id) end++;
    const value = encode(text.slice(start, end));
    start = end;
    const run = id ? layer.styleOverrideTable[id] : undefined;
    if (!run) {
      result += value;
      continue;
    }
    const css: Record<string, string> = {};
    const family = run.fontFamily?.replace(/[^\p{L}\p{N} -]/gu, '').trim();
    if (family) css.fontFamily = `'${family}',Geist,sans-serif`;
    if (Number.isFinite(run.fontSize)) css.fontSize = `${run.fontSize}px`;
    if (Number.isFinite(run.fontWeight)) css.fontWeight = String(run.fontWeight);
    if (run.fontStyle || run.italic !== undefined)
      css.fontStyle = (run.italic ?? /italic/i.test(run.fontStyle ?? '')) ? 'italic' : 'normal';
    if (Number.isFinite(run.lineHeightPx)) css.lineHeight = `${run.lineHeightPx}px`;
    else if (Number.isFinite(run.lineHeightPercentFontSize))
      css.lineHeight = `${run.lineHeightPercentFontSize}%`;
    if (Number.isFinite(run.letterSpacing)) css.letterSpacing = `${run.letterSpacing}px`;
    if (run.textDecoration)
      css.textDecoration =
        run.textDecoration === 'UNDERLINE'
          ? 'underline'
          : run.textDecoration === 'STRIKETHROUGH'
            ? 'line-through'
            : 'none';
    if (run.textCase)
      css.textTransform =
        run.textCase === 'UPPER' ? 'uppercase' : run.textCase === 'LOWER' ? 'lowercase' : 'none';
    const fill = run.fills?.find((p) => p.visible !== false);
    if (fill?.type === 'SOLID' && fill.color) css.color = hex(fill.color, fill.opacity);
    const attr = react
      ? `{${JSON.stringify(css)}}`
      : `"${Object.entries(css)
          .map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${v}`)
          .join(';')}"`;
    result += `<span style=${attr}>${value}</span>`;
  }
  return result;
}
