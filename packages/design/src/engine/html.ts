import type { SceneNode } from './scene.ts';

import { isComponentDefinition } from './animations.ts';
import { reactComponents } from './components.ts';
import { gradient, stretchMatrix } from './paints.ts';
import { hex } from './scene.ts';
import { renderText } from './textRuns.ts';
import { vueComponents, vueText } from './vue.ts';

export type CodeOptions = (
  | { framework: 'html'; styles: 'css' | 'tailwind' }
  | { framework: 'react' | 'vue'; styles: 'modules' | 'tailwind' }
) & { layout?: 'adaptive' | 'exact' };
const esc = (v: string) =>
  v
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const num = (n = 0) => (Number.isFinite(n) ? Number(n.toFixed(3)) : 0);
const px = (n?: number) => `${num(n)}px`;
const color = (c?: string) => (c && /^#[\da-f]{3,8}$/i.test(c) ? c : undefined);
const axis = (n?: SceneNode) =>
  ['HORIZONTAL', 'VERTICAL'].includes(n?.source.layoutMode ?? '')
    ? n?.source.layoutMode
    : undefined;
const alignment = (a?: string) =>
  a === 'CENTER'
    ? 'center'
    : a === 'MAX'
      ? 'flex-end'
      : a === 'SPACE_BETWEEN'
        ? 'space-between'
        : 'flex-start';
type Rules = Record<string, string>;
const classes: Record<string, string> = {
  'display:block': 'block',
  'display:flex': 'flex',
  'position:absolute': 'absolute',
  'position:relative': 'relative',
  'box-sizing:border-box': 'box-border',
  'overflow:hidden': 'overflow-hidden',
  'overflow:visible': 'overflow-visible',
  'white-space:pre': 'whitespace-pre',
  'align-items:center': 'items-center',
  'justify-content:center': 'justify-center',
  'justify-content:space-between': 'justify-between',
  'flex-direction:column': 'flex-col',
  'flex-direction:row': 'flex-row',
  'width:max-content': 'w-max',
  'height:max-content': 'h-max',
  'flex-shrink:0': 'shrink-0'
};
const prefixes: Record<string, string> = {
  width: 'w',
  height: 'h',
  left: 'left',
  top: 'top',
  gap: 'gap',
  'border-radius': 'rounded',
  padding: 'p',
  'letter-spacing': 'tracking',
  'line-height': 'leading'
};
function utility(k: string, v: string) {
  const key = `${k}:${v}`;
  const val = v.replaceAll(' ', '_');
  return classes[key] ?? (prefixes[k] ? `${prefixes[k]}-[${val}]` : `[${k}:${val}]`);
}
function rules(n: SceneNode, parent: SceneNode | undefined, adaptive: boolean) {
  const s = n.source;
  const b = n.box;
  const a = adaptive && axis(n);
  const p = adaptive && axis(parent);
  const flow = p && s.layoutPositioning !== 'ABSOLUTE';
  const r: Rules = {
    'box-sizing': 'border-box',
    position: parent && !flow ? 'absolute' : 'relative',
    display: a ? 'flex' : 'block',
    width: px(b.width),
    height: px(b.height)
  };
  if (parent && !flow) {
    r.left = px(b.x - parent.box.x);
    r.top = px(b.y - parent.box.y);
  }
  if (flow) {
    r['flex-shrink'] = '0';
    const gap = parent?.source.itemSpacing ?? 0;
    if (
      gap < 0 &&
      parent?.children.find(
        (c) => c.source.visible !== false && c.source.layoutPositioning !== 'ABSOLUTE'
      ) !== n
    )
      r[p === 'HORIZONTAL' ? 'margin-left' : 'margin-top'] = px(gap);
  }
  if (adaptive) {
    const resize = s.style?.textAutoResize;
    for (const dim of ['width', 'height'] as const) {
      const w = dim === 'width';
      const main = w === (a === 'HORIZONTAL');
      const size =
        (w ? s.layoutSizingHorizontal : s.layoutSizingVertical) ??
        ((a && (main ? s.primaryAxisSizingMode : s.counterAxisSizingMode) === 'AUTO') ||
        resize === 'WIDTH_AND_HEIGHT' ||
        (!w && resize === 'HEIGHT')
          ? 'HUG'
          : 'FIXED');
      if (
        size === 'HUG' &&
        (s.type === 'TEXT' ||
          (a &&
            n.children.some(
              (c) => c.source.visible !== false && c.source.layoutPositioning !== 'ABSOLUTE'
            )))
      )
        r[dim] = 'max-content';
      if (size === 'FILL' && flow) {
        if (w === (p === 'HORIZONTAL')) {
          r.flex = '1 1 0%';
          r[`min-${dim}`] = '0px';
          delete r[dim];
          delete r['flex-shrink'];
        } else {
          r['align-self'] = 'stretch';
          r[dim] = 'auto';
        }
      }
    }
  }
  if (a) {
    r['flex-direction'] = a === 'HORIZONTAL' ? 'row' : 'column';
    r['align-items'] = alignment(s.counterAxisAlignItems);
    r['justify-content'] = alignment(s.primaryAxisAlignItems);
    r.gap = px(Math.max(0, s.itemSpacing ?? 0));
    r.padding = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(px).join(' ');
  }
  if (s.opacity !== undefined && s.opacity !== 1) r.opacity = String(num(s.opacity));
  if (s.clipsContent) r.overflow = 'hidden';
  if (s.type === 'TEXT') {
    const t = s.style;
    const size = t?.fontSize ?? 14;
    const family = (t?.fontFamily || 'Geist').replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'Geist';
    Object.assign(r, {
      color: color(n.fill) ?? '#171717',
      'font-family': `'${family}',Geist,sans-serif`,
      'font-size': px(size),
      'font-weight': String(num(t?.fontWeight ?? 400)),
      'line-height': px(t?.lineHeightPx ?? size * 1.25),
      'letter-spacing': px(t?.letterSpacing),
      'white-space':
        (adaptive || b.height > (t?.lineHeightPx ?? size * 1.25) * 1.5) &&
        r.width !== 'max-content' &&
        s.layoutSizingHorizontal !== 'HUG' &&
        t?.textAutoResize !== 'WIDTH_AND_HEIGHT'
          ? 'pre-wrap'
          : 'pre',
      'text-align':
        t?.textAlignHorizontal === 'CENTER'
          ? 'center'
          : t?.textAlignHorizontal === 'RIGHT'
            ? 'right'
            : 'left'
    });
    if (t?.italic ?? /italic/i.test(t?.fontStyle ?? '')) r['font-style'] = 'italic';
    if (t?.textDecoration === 'STRIKETHROUGH') r['text-decoration'] = 'line-through';
    if (t?.textDecoration === 'UNDERLINE') r['text-decoration'] = 'underline';
    if (t?.textCase === 'UPPER') r['text-transform'] = 'uppercase';
    if (t?.textCase === 'LOWER') r['text-transform'] = 'lowercase';
    if (t?.textAlignVertical === 'CENTER' || t?.textAlignVertical === 'BOTTOM') {
      r.display = 'flex';
      r['flex-direction'] = 'column';
      r['justify-content'] = t.textAlignVertical === 'CENTER' ? 'center' : 'flex-end';
    }
  } else if (
    s.type === 'VECTOR' ||
    (!s.fills?.some((p) => p.type.startsWith('GRADIENT_')) &&
      !n.children.length &&
      !!(s.fillGeometry?.length || s.strokeGeometry?.length) &&
      !n.imageUrl)
  )
    r.overflow = 'visible';
  else {
    if (color(n.fill)) r['background-color'] = n.fill!;
    const shadows: string[] = [];
    if (color(n.stroke) && s.individualStrokeWeights) {
      const weights = s.individualStrokeWeights;
      for (const [x, y] of [
        [weights.left, 0],
        [-weights.right, 0],
        [0, weights.top],
        [0, -weights.bottom]
      ]) {
        const inside = s.strokeAlign === 'OUTSIDE' ? 0 : s.strokeAlign === 'CENTER' ? 0.5 : 1;
        if (!x && !y) continue;
        if (inside) shadows.push(`inset ${px(x * inside)} ${px(y * inside)} 0 ${n.stroke}`);
        if (inside < 1)
          shadows.push(`${px(-x * (1 - inside))} ${px(-y * (1 - inside))} 0 ${n.stroke}`);
      }
    } else if (color(n.stroke)) {
      const w = s.strokeWeight ?? 1;
      const inside = s.strokeAlign === 'OUTSIDE' ? 0 : s.strokeAlign === 'CENTER' ? w / 2 : w;
      if (inside) shadows.push(`inset 0 0 0 ${px(inside)} ${n.stroke}`);
      if (w > inside) shadows.push(`0 0 0 ${px(w - inside)} ${n.stroke}`);
    }
    for (const effect of s.effects ?? []) {
      if (effect.visible === false) continue;
      if (effect.type === 'LAYER_BLUR') r.filter = `blur(${px(effect.radius)})`;
      if (effect.type === 'BACKGROUND_BLUR') r['backdrop-filter'] = `blur(${px(effect.radius)})`;
      if (effect.color && (effect.type === 'DROP_SHADOW' || effect.type === 'INNER_SHADOW')) {
        shadows.push(
          `${
            (effect.type === 'INNER_SHADOW' ? 'inset ' : '') +
            [effect.offset?.x, effect.offset?.y, effect.radius, effect.spread].map(px).join(' ')
          } ${hex(effect.color)}`
        );
      }
    }
    if (shadows.length) r['box-shadow'] = shadows.join(', ');
    if (s.rectangleCornerRadii?.length === 4)
      r['border-radius'] = s.rectangleCornerRadii.map(px).join(' ');
    else if (s.type === 'ELLIPSE' || s.cornerRadius)
      r['border-radius'] = s.type === 'ELLIPSE' ? '50%' : px(s.cornerRadius);
  }
  const background = gradient(s, b);
  if (background && s.type !== 'VECTOR') {
    r['background-image'] = background;
    if (s.type === 'TEXT') {
      r['background-clip'] = 'text';
      r.color = 'transparent';
    }
  }
  return r;
}
function vector(n: SceneNode, id: string, jsx: boolean) {
  const s = n.source;
  const g = s.radialGradient;
  const prop = (attr: string) => (jsx ? attr.replace(/-./g, (c) => c[1].toUpperCase()) : attr);
  const path = (p: string) => (/^[mzlhvcsqtae0-9.,+\s-]*$/i.test(p) ? p : '');
  const grad = g
    ? `<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${num(g.x)}" cy="${num(
        g.y
      )}" r="${num(g.radius)}">${g.stops
        .map(
          ([offset, c]) =>
            `<stop offset="${num(offset)}" ${prop('stop-color')}="${color(c) ?? '#000'}"/>`
        )
        .join('')}</radialGradient></defs>`
    : '';
  const paint = s.fills?.find((p) => p.visible !== false);
  const background = gradient(s, n.box);
  const handles = paint?.gradientHandlePositions;
  let definition = grad;
  if (background && handles && paint?.gradientStops) {
    const stops = paint.gradientStops
      .map(
        (stop) =>
          `<stop offset="${num(stop.position)}" ${prop('stop-color')}="${hex(stop.color, paint.opacity)}"/>`
      )
      .join('');
    const [a, b, c] = handles.map((point) => ({
      x: point.x * n.box.width,
      y: point.y * n.box.height
    }));
    const transform = [b.x - a.x, b.y - a.y, c.x - a.x, c.y - a.y, a.x, a.y]
      .map((v) => num(v))
      .join(' ');
    if (paint.type === 'GRADIENT_RADIAL')
      definition = `<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="matrix(${transform})">${stops}</radialGradient></defs>`;
    else if (paint.type === 'GRADIENT_LINEAR')
      definition = `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1" y2="0" gradientTransform="matrix(${transform})">${stops}</linearGradient></defs>`;
    else {
      const css = jsx
        ? `{{width:'100%',height:'100%',background:'${background}'}}`
        : `"width:100%;height:100%;background:${background}"`;
      definition = `<defs><pattern id="${id}" patternUnits="userSpaceOnUse" width="${num(n.box.width)}" height="${num(n.box.height)}"><foreignObject width="100%" height="100%"><div style=${css}></div></foreignObject></pattern></defs>`;
    }
  }
  const fill = definition ? `url(#${id})` : (color(n.fill) ?? 'none');
  const stroke =
    color(n.stroke) && !s.strokeGeometry?.length
      ? ` stroke="${n.stroke}" ${prop('stroke-width')}="${num(s.strokeWeight ?? 1)}" ${prop(
          'stroke-linejoin'
        )}="round" ${prop('stroke-linecap')}="round"`
      : '';
  return `<g transform="translate(${num(s.pathOffset?.x)} ${num(s.pathOffset?.y)})">${definition}${(
    s.fillGeometry ?? []
  )
    .map(
      (p) =>
        `<path d="${path(p.path)}" fill="${fill}" ${prop('fill-rule')}="${
          p.windingRule === 'EVENODD' ? 'evenodd' : 'nonzero'
        }"${stroke}/>`
    )
    .join('')}${(s.strokeGeometry ?? [])
    .map((p) => `<path d="${path(p.path)}" fill="${color(n.stroke) ?? '#000'}"/>`)
    .join('')}</g>`;
}

export function generateSource(
  root: SceneNode,
  options: CodeOptions = { framework: 'html', styles: 'css' },
  inline = true,
  sceneIndex?: number
) {
  const jsx = options.framework === 'react';
  const tw = options.styles === 'tailwind';
  const styles: string[] = [];
  const tokens = new Set<string>();
  const assets: Record<string, string> = {};
  const paths = new Map<string, string>();
  const components = reactComponents();
  const vue = options.framework === 'vue' ? vueComponents(!tw) : undefined;
  const keyframes = new Map<string, string>();
  const animations = new Map<string, string[]>();
  const classCache = new Map<string, string>();
  let count = 0;
  function visit(n: SceneNode, parent?: SceneNode, level = 0): [string, string] {
    const s = n.source;
    const id = `${sceneIndex === undefined ? '' : `root${num(sceneIndex)}_`}layer${++count}`;
    const r = rules(n, parent, options.layout === 'adaptive');
    const variants: string[] = [];
    if (n.states) {
      for (const state of ['hover', 'active'] as const) {
        const variant = n.states?.[state];
        if (!variant) continue;
        const base = `.${id}`;
        const selector = `${base}:${state}`;
        const proxy = `${base}[data-${state}]`;
        const paint = (key: 'fills' | 'strokes') => {
          const p = variant[key]?.find((v) => v.visible !== false);
          return p?.type === 'SOLID' && p.color ? hex(p.color, p.opacity) : undefined;
        };
        const updated = rules(
          { ...n, source: variant, fill: paint('fills'), stroke: paint('strokes') },
          parent,
          false
        );
        const changes = [
          'background-color',
          'background-image',
          'border-radius',
          'box-shadow',
          'opacity',
          'filter',
          'backdrop-filter'
        ].filter((k) => updated[k] !== r[k]);
        if (tw) {
          for (const k of changes) variants.push(`${state}:${utility(k, updated[k] ?? 'initial')}`);
        } else if (changes.length) {
          const declarations = changes.map((k) => `${k}: ${updated[k] ?? 'initial'};`);
          styles.push(
            `${selector + (sceneIndex === undefined ? '' : `, ${proxy}`)} { ${declarations.join(
              ' '
            )} }`
          );
        }
      }
    }
    const animation =
      n.animation && (sceneIndex === undefined || !isComponentDefinition(n))
        ? n.animation
        : undefined;
    const fingerprint =
      (jsx || vue || animation) && !tw && !n.states
        ? JSON.stringify([r, animation?.frames, animation?.timing])
        : undefined;
    const reused = fingerprint ? classCache.get(fingerprint) : undefined;
    if (fingerprint && !reused) classCache.set(fingerprint, id);
    if (animation && !reused) {
      const { frames, timing } = animation;
      const key = keyframes.get(frames) ?? `motion_${id}`;
      keyframes.set(frames, key);
      const shorthand = `${key} ${timing}`;
      const selectors = animations.get(shorthand) ?? [];
      selectors.push(`.${id}`);
      animations.set(shorthand, selectors);
      if (tw) variants.push(id);
    }
    const name = tw
      ? Object.entries(r)
          .map(([k, v]) => utility(k, v))
          .concat(variants)
          .join(' ')
      : (reused ?? id);
    if (tw) name.split(' ').forEach((t) => tokens.add(t));
    else if (!reused)
      styles.push(
        `.${id} {\n${Object.entries(r)
          .map(([k, v]) => `  ${k}: ${v};`)
          .join('\n')}\n}`
      );
    const svg =
      !r['background-image'] &&
      (s.type === 'VECTOR' ||
        (!n.children.length &&
          !!(s.fillGeometry?.length || s.strokeGeometry?.length) &&
          !n.imageUrl &&
          s.type !== 'TEXT'));
    const tag = svg ? 'svg' : s.type === 'TEXT' ? 'span' : 'div';
    const children = n.children
      .filter((c) => c.source.visible !== false)
      .map((c) => visit(c, n, level + 1));

    const pad = '  '.repeat(level);
    function render(component: boolean) {
      const react = component && jsx;
      const attr = react
        ? tw
          ? `className="${name}"`
          : `className={styles.${name}}`
        : component && vue && !tw
          ? `:class="$style.${name}"`
          : `class="${name}"`;
      const identity =
        sceneIndex === undefined
          ? ''
          : ` data-node-id="${esc(n.id)}" data-node-type="${esc(s.type)}"`;
      let content = '';
      if (svg) content = vector(n, `paint${id}`, react);
      else if (s.type === 'TEXT')
        content = renderText(
          s,
          (text) =>
            react
              ? `{${JSON.stringify(text).replaceAll('<', '\\u003c')}}`
              : component && vue
                ? vueText(text)
                : esc(text),
          react
        );
      if (s.type === 'TEXT' && s.characterStyleOverrides?.length && r.display === 'flex')
        content = `<span>${content}</span>`;
      function image(data: string, stroke: boolean) {
        if (
          !/^(?:(?:https?:\/\/[\w.[\]:-]+)?\/|\.\/)?(?:[\w.%~-]+\/)*[\w.-]+\.(?:png|jpe?g)$/i.test(
            data
          )
        )
          return '';
        const paint = (stroke ? s.strokes : s.fills)?.find(
          (p) => p.visible !== false && p.type === 'IMAGE'
        );
        const fit =
          paint?.scaleMode === 'FILL' ? 'cover' : paint?.scaleMode === 'FIT' ? 'contain' : 'fill';
        const opacity = num(paint?.opacity ?? 1);
        const attributes = react
          ? `{{position:'absolute',inset:0,width:'100%',height:'100%',borderRadius:'inherit',objectFit:'${fit}',opacity:${opacity}}}`
          : `"position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;object-fit:${fit};opacity:${opacity}"`;
        let uri = data;
        if (!inline) {
          let path = paths.get(data);
          if (!path) {
            path = `assets/image-${paths.size + 1}${/\.png$/i.test(data) ? '.png' : '.jpg'}`;
            paths.set(data, path);
            assets[path] = data;
          }
          uri = `./${path}`;
        }
        const src =
          react && !inline ? `{new URL("${uri}", import.meta.url).href}` : `"${esc(uri)}"`;
        let img = `<img alt="" loading="lazy" decoding="async" style=${attributes} src=${src}/>`;
        if (
          paint?.scaleMode === 'TILE' ||
          (paint?.scaleMode === 'STRETCH' && paint.imageTransform)
        ) {
          const clip = react
            ? "{{position:'absolute',inset:0,overflow:'hidden',borderRadius:'inherit'}}"
            : '"position:absolute;inset:0;overflow:hidden;border-radius:inherit"';
          if (paint.scaleMode === 'TILE') {
            const scale = Math.max(0.001, num(paint.scalingFactor ?? 1));
            const size = num(100 / scale);
            const background = inline
              ? `'url(${uri})'`
              : `'url(' + new URL("${uri}", import.meta.url).href + ')'`;
            const tile = react
              ? `{{position:'absolute',inset:0,width:'${size}%',height:'${size}%',backgroundImage:${background},transformOrigin:'0 0',transform:'scale(${scale})',opacity:${opacity}}}`
              : `"position:absolute;inset:0;width:${size}%;height:${size}%;background-image:url(${uri});transform-origin:0 0;transform:scale(${scale});opacity:${opacity}"`;
            if (component && vue && !inline) {
              const tileId = [id, stroke ? 'StrokeTile' : 'FillTile'].join('');
              styles.push(`.${tileId} { background-image:url(${uri}); }`);
              const attr = tw ? `class="${tileId}"` : `:class="$style.${tileId}"`;
              img = `<span ${attr} style=${tile.replace(`background-image:url(${uri});`, '')}></span>`;
            } else img = `<span style=${tile}></span>`;
          } else if (paint.imageTransform) {
            const matrix = stretchMatrix(paint.imageTransform, n.box) ?? 'none';
            const transform = react
              ? `{{position:'absolute',inset:0,transformOrigin:'0 0',transform:'${matrix}'}}`
              : `"position:absolute;inset:0;transform-origin:0 0;transform:${matrix}"`;
            img = `<span style=${transform}>${img}</span>`;
          }
          img = `<span style=${clip}>${img}</span>`;
        }
        return stroke ? ringLayer(img) : img;
      }
      function ringLayer(img: string) {
        const weights = s.individualStrokeWeights;
        const width = weights
          ? [weights.top, weights.right, weights.bottom, weights.left].map(px).join(' ')
          : px(s.strokeWeight ?? 1);
        const mask = 'linear-gradient(white 0 0) content-box,linear-gradient(white 0 0)';
        const ring = react
          ? `{{position:'absolute',inset:0,padding:'${width}',borderRadius:'inherit',mask:'${mask}',maskComposite:'exclude',pointerEvents:'none'}}`
          : `"position:absolute;inset:0;padding:${width};border-radius:inherit;mask:${mask};mask-composite:exclude;pointer-events:none"`;
        return `<span style=${ring}>${img}</span>`;
      }
      if (!svg && s.type !== 'TEXT' && n.imageUrl) content = image(n.imageUrl, false);
      if (children.length)
        content += `\n${children.map((c) => c[component ? 1 : 0]).join('\n')}\n${pad}`;
      if (!svg && s.type !== 'TEXT' && n.strokeImageUrl) content += image(n.strokeImageUrl, true);
      if (!svg && s.type !== 'TEXT' && s.strokes?.length) {
        const stroke = gradient({ ...s, fills: s.strokes }, n.box);
        if (stroke) {
          const css = react
            ? `{{position:'absolute',inset:0,background:'${stroke}'}}`
            : `"position:absolute;inset:0;background:${stroke}"`;
          content += ringLayer(`<span style=${css}></span>`);
        }
      }
      if (component && vue && n.component && tag === 'div') return vue.call(n, attr, content, pad);
      if (react && n.component && tag === 'div') return components.call(n, attr, tag, content, pad);
      return `${pad}<${tag} ${attr}${identity}>${content}</${tag}>`;
    }
    return [render(false), jsx || vue ? render(true) : ''];
  }
  const [markup, tsx] = visit(root);
  if (animations.size) {
    for (const [frames, key] of keyframes) styles.push(`@keyframes ${key} { ${frames} }`);
    const rules = Array.from(
      animations,
      ([shorthand, selectors]) => `  ${selectors.join(', ')} { animation: ${shorthand}; }`
    );
    styles.push(`@media (prefers-reduced-motion: no-preference) {\n${rules.join('\n')}\n}`);
  }
  const css = styles.join('\n\n');
  if (vue) {
    const files = vue.finish(tsx, css);
    if (tw && css)
      files['Design.vue'] += `
<style>
${css}
</style>
`;
    return { code: files['Design.vue'], files, markup, tokens: [...tokens], css, assets };
  }
  const head = '<!doctype html>\n<html><head><meta charset="utf-8"><title>Design</title>';
  const html = `${
    head
  }<link rel="stylesheet" href="./styles.css"></head>\n<body style="margin:0">\n${
    markup
  }\n</body></html>`;
  const defs = components.finish(inline, !tw, tsx);
  const code = jsx
    ? `${
        defs.imports +
        (tw && css ? "import './animations.css'\n" : '') +
        (tw || (!tsx.includes('styles.') && !(inline && defs.source.includes('styles.')))
          ? ''
          : "import styles from './Design.module.css'\n\n")
      }export default function Design() {\n  return (\n${tsx
        .split('\n')
        .map((l) => `    ${l}`)
        .join('\n')}\n  )\n}\n${inline && defs.source ? `\n${defs.source}\n` : ''}`
    : html;
  const files: Record<string, string> = { [jsx ? 'Design.tsx' : 'index.html']: code };
  if (jsx && tw && css) files['animations.css'] = css;
  if (!inline && defs.source) files['Components.tsx'] = defs.source;
  if (!tw) files[jsx ? 'Design.module.css' : 'styles.css'] = css;
  return { code, files, markup, tokens: [...tokens], css, assets };
}
