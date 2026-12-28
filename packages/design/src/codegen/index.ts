import type { CodeOptions } from '../engine/html.ts';
import type { SceneNode } from '../engine/scene.ts';

import { generateSource } from '../engine/html.ts';
import { exportFonts } from '../engine/resources.ts';

export { type CodeOptions, generateSource } from '../engine/html.ts';

export async function generateCode(
  root: SceneNode,
  options: CodeOptions = { framework: 'html', styles: 'css' },
  fontCss = ''
) {
  const { code, files, markup, tokens, css, assets } = generateSource(root, options, false);
  let sheet = css;
  if (options.styles === 'tailwind') {
    const { compile } = await import('tailwindcss');
    sheet = (await compile('@tailwind utilities;')).build(tokens) + css;
    if (options.framework === 'html') files['styles.css'] = sheet;
  }
  const fontSheet = exportFonts(root, fontCss, assets);
  if (fontSheet) {
    files['fonts.css'] = fontSheet;
    if (options.framework === 'html')
      files['index.html'] = files['index.html'].replace(
        '</head>',
        '<link rel="stylesheet" href="./fonts.css"></head>'
      );
    else if (options.framework === 'react')
      files['Design.tsx'] = `import './fonts.css';\n${files['Design.tsx']}`;
    else files['Design.vue'] += '\n<style src="./fonts.css"></style>\n';
  }
  const embedded = markup.replace(
    /(src="|background-image:url\()\.\/(assets\/image-\d+\.(?:jpg|png))(?=[")])/g,
    (_, prefix, path) => prefix + assets[path]
  );
  const preview = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data:; font-src 'self' data:; style-src 'unsafe-inline'"><style>body{margin:0}${fontSheet.replace(/url\(\.\/(fonts\/[^)]+)\)/g, (_, path) => `url(${assets[path]})`)}${sheet}</style><body>${embedded}</body>`;
  return {
    code: files['Design.tsx'] ?? files['index.html'] ?? files['Design.vue'] ?? code,
    files,
    preview,
    assets
  };
}
