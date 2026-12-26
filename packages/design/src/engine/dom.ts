import type { Box, Camera, Point, Scene, SceneNode } from './scene.ts';

import { generateSource } from './html.ts';
import { bounds } from './scene.ts';

export { prepareFonts } from './fonts.ts';

// Share only the bundled fallback and the active project fonts with the isolated canvas.
function fonts() {
  const fonts: string[] = [];
  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules) {
        if (
          rule instanceof CSSFontFaceRule &&
          rule.style.fontFamily.replace(/['"]/g, '') === 'Geist Variable' &&
          rule.cssText.includes('data:font/')
        )
          fonts.push(rule.cssText.replace('Geist Variable', 'Geist'));
      }
    } catch {
      /* External stylesheets are not readable. */
    }
  }
  const project = document.querySelector('style[data-design-fonts]')?.textContent;
  if (project) fonts.push(project);
  return fonts.join('\n');
}
function createRoot(
  doc: Document,
  n: SceneNode,
  index: number,
  origin: Point,
  resolve?: (uri: string) => string
) {
  const { markup, css, assets } = generateSource(
    n,
    { framework: 'html', styles: 'css' },
    !resolve,
    index
  );
  const root = doc.createElement('div');
  Object.assign(root.style, {
    position: 'absolute',
    left: `${n.box.x - origin.x}px`,
    top: `${n.box.y - origin.y}px`,
    width: `${n.box.width}px`,
    height: `${n.box.height}px`,
    pointerEvents: 'none'
  });
  const style = doc.createElement('style');
  style.textContent = `${css}\n.root${index}_layer1 { pointer-events:auto }`;
  root.innerHTML = resolve
    ? markup.replace(
        /src="\.\/(assets\/image-\d+\.(?:jpg|png))"/g,
        (_, path) => `src="${resolve(assets[path])}"`
      )
    : markup;
  root.prepend(style);
  return root;
}
function extent(n: SceneNode): Box {
  if (n.source.clipsContent || !n.children.length) return n.box;
  return bounds([n, ...n.children.map((c) => ({ ...c, box: extent(c) }))]);
}
export const designDocument =
  '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data: blob:; font-src data:"><style>html,body{margin:0;overflow:clip;user-select:none}svg[data-node-id]{pointer-events:visiblePainted}</style><body></body>';

// Mount one document per page. A camera change only touches the transform and
// frames entering/leaving the viewport, never the existing layer DOM.
export function mountScene(doc: Document, scene: Scene) {
  // Share bitmap URLs across all instances, including remounts after zooming.
  const urls = new Map<string, string>();
  function imageURL(uri: string) {
    const cached = urls.get(uri);
    if (cached) return cached;
    const base = uri.indexOf(',');
    try {
      const data = Uint8Array.from(atob(uri.slice(base + 1)), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([data], { type: uri.slice(5, uri.indexOf(';')) }));
      urls.set(uri, url);
      return url;
    } catch {
      return uri;
    }
  }
  const plane = doc.createElement('div');
  plane.style.cssText = 'position:absolute;inset:0;transform-origin:0 0;pointer-events:none';
  const style = doc.createElement('style');
  style.textContent = fonts();
  doc.body.replaceChildren(style, plane);
  const roots = scene.roots.map((n, index) => ({ n, index, box: extent(n) }));
  const mounted = new Map<number, HTMLElement>();
  const flags = { hover: [] as Element[], active: [] as Element[] };
  function mark(state: keyof typeof flags, el?: Element | null) {
    if (el && flags[state][0] === el) return;
    for (const node of flags[state]) node.removeAttribute(`data-${state}`);
    flags[state] = [];
    for (let node = el; node && node !== plane; node = node.parentElement) {
      if (node.hasAttribute('data-node-id')) {
        node.setAttribute(`data-${state}`, '');
        flags[state].push(node);
      }
    }
  }
  return {
    update(cam: Camera, width: number, height: number) {
      plane.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.zoom})`;
      let next: HTMLElement | null = null;
      for (let i = roots.length - 1; i >= 0; i--) {
        const { box: b, n, index } = roots[i];
        const x = cam.x + b.x * cam.zoom;
        const y = cam.y + b.y * cam.zoom;
        let element = mounted.get(index);
        if (
          n.source.visible === false ||
          x > width + 180 ||
          y > height + 180 ||
          x + b.width * cam.zoom < -180 ||
          y + b.height * cam.zoom < -180
        ) {
          element?.remove();
          mounted.delete(index);
          continue;
        }
        if (!element) {
          element = createRoot(doc, n, index, { x: 0, y: 0 }, imageURL);
          plane.insertBefore(element, next);
          mounted.set(index, element);
        }
        next = element;
      }
    },
    hit(point: Point, state?: keyof typeof flags) {
      const el = doc.elementFromPoint(point.x, point.y)?.closest('[data-node-id]');
      if (state) mark(state, el);
      const id = el?.getAttribute('data-node-id');
      return id ? scene.byId.get(id) : undefined;
    },
    clear: (state: keyof typeof flags) => mark(state),
    dispose() {
      plane.remove();
      style.remove();
      mounted.clear();
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
    }
  };
}

// Serialize the same isolated DOM at document scale. A temporary bitmap is
// used solely to encode the raster output, never to lay out or paint layers.
export async function rasterSelection(nodes: SceneNode[], scale: number, format: 'jpeg' | 'png') {
  const chosen = new Set(nodes);
  const roots = nodes.filter((n) => {
    if (n.source.visible === false) return false;
    for (let p = n.parent; p; p = p.parent) if (chosen.has(p)) return false;
    return true;
  });
  const box = bounds(roots);
  const width = Math.ceil(box.width * scale);
  const height = Math.ceil(box.height * scale);
  if (!roots.length || width < 1 || height < 1)
    throw new Error('Select a layer with a visible area.');
  if (width * height > 32000000 || Math.max(width, height) > 16384)
    throw new Error('Choose a smaller scale or fewer layers.');
  const body = document.createElement('div');
  body.style.cssText = 'position:relative;width:100%;height:100%';
  const style = document.createElement('style');
  style.textContent = fonts();
  body.append(style, ...roots.map((n, i) => createRoot(document, n, i, box)));
  const xml = new XMLSerializer().serializeToString(body);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width / scale} ${height / scale}"><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  if (format === 'jpeg') {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(img, 0, 0);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode image.'))),
      `image/${format}`,
      0.95
    )
  );
}
