import type { Box, Layer, SceneNode } from './scene.ts';

export function familyName(name: string) {
  return name === 'Geist' ? 'Geist Variable' : name;
}
export function fontStack(name: string) {
  return `${JSON.stringify(familyName(name))},"Geist Variable",sans-serif`;
}
// FontFaceSet.check can return true for a family the browser has never seen.
// Compare two distinct fallback stacks before treating a local face as available.
async function available(name: string, sample: string) {
  const face = JSON.stringify(familyName(name));
  try {
    const loaded = await document.fonts.load(`500 16px ${face}`, sample);
    if (loaded.length) return loaded.every((f) => f.status === 'loaded');
  } catch {
    return false;
  }
  const width = (stack: string) => textWidth(`WwmM1I0@${sample}`, `48px ${stack}`, 0);
  return ['monospace', 'serif'].some((base) => width(`${face},${base}`) !== width(base));
}
export async function prepareFonts(nodes: SceneNode[] = []) {
  const families = new Map<string, Set<string>>();
  function collect(node: SceneNode) {
    if (node.source.visible === false) return;
    if (node.source.type === 'TEXT') {
      const name = node.source.style?.fontFamily || 'Geist';
      const chars = families.get(name) ?? new Set<string>();
      for (const c of node.source.characters ?? '') chars.add(c);
      families.set(name, chars);
      for (const run of Object.values(node.source.styleOverrideTable ?? {})) {
        if (run.fontFamily && !families.has(run.fontFamily))
          families.set(run.fontFamily, new Set(chars));
      }
    }
    node.children.forEach(collect);
  }
  nodes.forEach(collect);
  const fallback = await available('Geist', 'AaЯя');
  const names = [...families.keys()];
  const checks = await Promise.all(
    names.map((f) => available(f, [...families.get(f)!].join('') || 'Aa'))
  );
  await document.fonts.ready;
  return {
    missing: names.filter((_, i) => !checks[i]),
    fallback: fallback ? 'Geist' : 'sans-serif'
  };
}

function textWidth(text: string, font: string, spacing: number) {
  const span = document.createElement('span');
  span.style.cssText =
    'position:fixed;visibility:hidden;white-space:pre;width:max-content;left:0;top:0';
  span.style.font = font;
  span.style.letterSpacing = `${spacing}px`;
  span.textContent = text;
  document.body.append(span);
  const width = span.getBoundingClientRect().width;
  span.remove();
  return width;
}
export function measureHugText(layer: Layer, box: Box, measure?: (text: string) => number) {
  const style = layer.style;
  const auto = style?.textAutoResize;
  const x =
    layer.layoutSizingHorizontal === 'HUG' ||
    (!layer.layoutSizingHorizontal && auto === 'WIDTH_AND_HEIGHT');
  const y =
    layer.layoutSizingVertical === 'HUG' ||
    (!layer.layoutSizingVertical && (auto === 'HEIGHT' || auto === 'WIDTH_AND_HEIGHT'));
  if (!x && !y) return;
  const lines = (layer.characters ?? '').split('\n');
  if (x) {
    if (!measure && typeof document !== 'undefined') {
      const italic = style?.italic ?? /italic/i.test(style?.fontStyle ?? '');
      const font = `${italic ? 'italic ' : ''}${style?.fontWeight ?? 400} ${style?.fontSize ?? 14}px ${fontStack(
        style?.fontFamily || 'Geist'
      )}`;
      measure = (text) => textWidth(text, font, style?.letterSpacing ?? 0);
    }
    if (measure) box.width = Math.ceil(Math.max(...lines.map(measure)));
  }
  if (y && (x || !layer.absoluteBoundingBox))
    box.height = lines.length * (style?.lineHeightPx ?? (style?.fontSize ?? 14) * 1.25);
}
