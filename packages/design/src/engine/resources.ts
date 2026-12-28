import type { Layer, SceneNode } from './scene.ts';

export function collectFamilies(layer: Layer, families: Set<string>) {
  if (layer.style?.fontFamily) families.add(layer.style.fontFamily.toLowerCase());
  for (const run of Object.values(layer.styleOverrideTable ?? {}))
    if (run.fontFamily) families.add(run.fontFamily.toLowerCase());
}

export function selectionResources(roots: SceneNode[]) {
  const families = new Set<string>();
  const images = new Set<string>();
  function visit(node: SceneNode) {
    collectFamilies(node.source, families);
    if (node.imageUrl) images.add(node.imageUrl);
    if (node.strokeImageUrl) images.add(node.strokeImageUrl);
    node.children.forEach(visit);
  }
  roots.forEach(visit);
  return { families, images };
}

// Only carry font-face descriptors into the viewer. Never inject arbitrary project CSS.
export function mapFontFaces(
  css: string,
  resolve: (url: string) => string,
  families?: Set<string>
) {
  const rules: string[] = [];
  for (const match of css.matchAll(/@font-face\s*\{([^{}]*)\}/gi)) {
    const body = match[1];
    const family = body
      .match(/font-family\s*:([^;]+)/i)?.[1]
      ?.trim()
      .replace(/^['"]|['"]$/g, '');
    if (
      !family ||
      !/^[\p{L}\p{N} -]+$/u.test(family) ||
      (families && !families.has(family.toLowerCase()))
    )
      continue;
    const url = body.match(/src\s*:\s*url\(\s*['"]?([^"'()\s]+)['"]?\s*\)/i)?.[1];
    if (!url || !/\.(?:woff2?|otf|ttf)$/i.test(url)) continue;
    const descriptors = body
      .split(';')
      .map((d) => d.trim())
      .filter((d) =>
        /^(?:font-weight|font-style|font-stretch|unicode-range):[\w+,.%\s-]+$/i.test(d)
      );
    rules.push(
      `@font-face{font-family:'${family}';${descriptors.join(';')};font-display:swap;src:url(${resolve(url)})}`
    );
  }
  return rules.join('\n');
}

export function exportFonts(root: SceneNode, css: string, assets: Record<string, string>) {
  const paths = new Map<string, string>();
  return mapFontFaces(
    css,
    (url) => {
      let path = paths.get(url);
      if (!path) {
        path = `fonts/font-${paths.size + 1}${url.slice(url.lastIndexOf('.'))}`;
        paths.set(url, path);
        assets[path] = url;
      }
      return `./${path}`;
    },
    selectionResources([root]).families
  );
}
