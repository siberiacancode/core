import type { CodeOptions } from '../engine/html.ts';
import type { SceneNode } from '../engine/scene.ts';

import { generateSource } from '../engine/html.ts';

export { type CodeOptions, generateSource } from '../engine/html.ts';

export async function generateCode(
  root: SceneNode,
  options: CodeOptions = { framework: 'html', styles: 'css' }
) {
  const { code, files, markup, tokens, css, assets } = generateSource(root, options, false);
  let sheet = css;
  if (options.styles === 'tailwind') {
    const { compile } = await import('tailwindcss');
    sheet = (await compile('@tailwind utilities;')).build(tokens) + css;
    if (options.framework === 'html') files['styles.css'] = sheet;
  }
  const embedded = markup.replace(
    /src="\.\/(assets\/image-\d+\.(?:jpg|png))"/g,
    (_, path) => `src="${assets[path]}"`
  );
  const preview = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'"><style>body{margin:0}${sheet}</style><body>${embedded}</body>`;
  return { code, files, preview, assets };
}
