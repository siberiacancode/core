import type { Font } from 'fontkit';

import { create } from 'fontkit';
import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

import type { Layer } from '../engine/scene.ts';

export const fontFile = /\.(?:woff2?|otf|ttf)$/i;

// Files for Latin and Cyrillic often share the same family, style and weight.
function unicodeRange(characters: number[]) {
  const ranges: string[] = [];
  for (let i = 0; i < characters.length; i++) {
    const start = characters[i];
    while (characters[i + 1] === characters[i] + 1) i++;
    const end = characters[i];
    ranges.push(`U+${start.toString(16)}${end === start ? '' : `-${end.toString(16)}`}`);
  }
  return ranges.join(',');
}

export async function projectFonts(directory: string, document: Layer) {
  const families = new Set<string>();
  function collect(layer: Layer) {
    if (layer.style?.fontFamily) families.add(layer.style.fontFamily.toLowerCase());
    for (const run of Object.values(layer.styleOverrideTable ?? {}))
      if (run.fontFamily) families.add(run.fontFamily.toLowerCase());
    layer.children?.forEach(collect);
  }
  collect(document);
  const css: string[] = [];
  async function walk(dir: string) {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.')) await walk(path);
      if (!entry.isFile() || !fontFile.test(entry.name)) continue;
      try {
        const bytes = await readFile(path);
        const font = create(bytes);
        if ('fonts' in font) continue;
        // The typographic family groups static weights such as SemiBold under one name.
        const preferred = (font as Font & { getName: (key: string) => string | null }).getName(
          'preferredFamily'
        );
        const family = [preferred, font.familyName].find(
          (name) => name && families.has(name.toLowerCase())
        );
        if (!family) continue;
        const axis = font.variationAxes.wght;
        const weight = axis ? `${axis.min} ${axis.max}` : (font['OS/2']?.usWeightClass ?? 400);
        const italic =
          font['OS/2']?.fsSelection.italic ||
          font.italicAngle ||
          /italic|oblique/i.test(font.subfamilyName);
        const mime = extname(path).slice(1).toLowerCase();
        const name = family.replace(/[^\p{L}\p{N} -]/gu, '').trim();
        css.push(
          `@font-face{font-family:'${name}';font-weight:${weight};font-style:${italic ? 'italic' : 'normal'};unicode-range:${unicodeRange(font.characterSet)};src:url(data:font/${mime};base64,${bytes.toString('base64')})}`
        );
      } catch (error) {
        console.warn(`Could not load font ${path}`, error);
      }
    }
  }
  await walk(directory);
  return css.join('\n');
}
