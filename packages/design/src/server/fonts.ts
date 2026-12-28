import type { Font } from 'fontkit';

import { create } from 'fontkit';
import { readdir, readFile, realpath } from 'node:fs/promises';
import { extname, join } from 'node:path';

import type { Layer } from '../engine/scene.ts';
import type { RegisterAsset } from './assets.ts';

import { collectFamilies } from '../engine/resources.ts';
import { assetName } from './assets.ts';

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

export async function projectFonts(
  directory: string,
  document: Layer,
  register: RegisterAsset,
  missing = new Set<string>()
) {
  const families = new Set<string>();
  function collect(layer: Layer) {
    collectFamilies(layer, families);
    layer.children?.forEach(collect);
  }
  collect(document);
  for (const name of families) if (name !== 'geist') missing.add(name);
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
        const url = register(path, assetName(bytes, extname(path)));
        const name = family.replace(/[^\p{L}\p{N} -]/gu, '').trim();
        missing.delete(family.toLowerCase());
        css.push(
          `@font-face{font-family:'${name}';font-weight:${weight};font-style:${italic ? 'italic' : 'normal'};unicode-range:${unicodeRange(font.characterSet)};font-display:swap;src:url(${url})}`
        );
      } catch (error) {
        console.warn(`Could not load font ${path}`, error);
      }
    }
  }
  await walk(await realpath(directory));
  return css.join('\n');
}
