import type { Argv } from 'yargs';

import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

import type { SceneNode } from '../src/engine/scene.ts';
import type { ProjectOptions } from './project.ts';

import { exportFonts } from '../src/engine/resources.ts';
import { cssOption, formats, resolveFormat } from '../src/formats.ts';
import { generateCode } from '../src/index.ts';
import { loadProject, print, projectOptions } from './project.ts';

interface ExportOptions extends ProjectOptions {
  css?: string;
  format?: string;
  framework?: string;
  layout: 'adaptive' | 'exact';
  node?: string;
  out?: string;
}
export const exportDesign = {
  command: 'export <input>',
  describe: 'Export a layer to source files or JSON',
  builder: (args: Argv) =>
    projectOptions(args)
      .option('node', { type: 'string', description: 'Layer ID from list' })
      .option('framework', { type: 'string', description: 'Target framework (html, react, vue)' })
      .option('css', { type: 'string', description: 'Style format (plain, tailwind, modules)' })
      .option('format', {
        alias: 'f',
        type: 'string',
        description: 'Source JSON or legacy format name'
      })
      .option('layout', {
        type: 'string',
        choices: ['exact', 'adaptive'] as const,
        default: 'exact' as const
      })
      .option('out', {
        alias: 'o',
        type: 'string',
        description: 'New output directory (defaults to stdout)'
      }),
  handler: async (options: ExportOptions) => {
    const result = await loadProject(options, 'export');
    if (!result) return;
    const { pages, project, valid, issues } = result;
    const { node, out } = options;
    const findNode = () => {
      let only;
      for (const page of pages) {
        const scene = project.pageScene(page.id);
        if (node) {
          const selected = scene.byId.get(node);
          if (selected) return selected;
        } else if (scene.roots.length) {
          if (only || scene.roots.length > 1) return;
          only = scene.roots[0];
        }
      }
      return only;
    };
    const root = findNode();
    if (!root)
      throw new Error(
        node ? `Unknown node ${node}` : 'Select a layer with --node id. Use list to find IDs.'
      );
    const format = resolveFormat(options);
    const { layout } = options;
    const output =
      format === 'json'
        ? {
            files: { 'node.json': JSON.stringify(root.source, null, 2) },
            assets: {} as Record<string, string>
          }
        : await generateCode(root, { ...formats[format], layout }, result.fontCss);
    const files: Record<string, string> = output.files;
    if (format === 'json') {
      const refs: Record<string, string> = Object.create(null);
      const collect = (node: SceneNode) => {
        const { imageKey, fills = [], strokes = [] } = node.source;
        for (const ref of [
          imageKey,
          ...fills.map((p) => p.imageRef),
          ...strokes.map((p) => p.imageRef)
        ]) {
          if (!ref) continue;
          const url = result.images?.[ref];
          if (!url) continue;
          const path = `images/${url.split('/').pop()!}`;
          output.assets[path] = url;
          refs[ref] = `./${path}`;
        }
        node.children.forEach(collect);
      };
      collect(root);
      if (Object.keys(refs).length)
        files['images.json'] = JSON.stringify(
          { error: false, status: 200, meta: { images: refs } },
          null,
          2
        );
      const css = exportFonts(root, result.fontCss, output.assets);
      if (css) files['fonts.css'] = css;
    }
    const assets: Record<string, string> = {};
    for (const [dest, url] of Object.entries(output.assets)) {
      const source = result.resources.get(url);
      if (!source) throw new Error(`Unresolved resource ${url}`);
      assets[dest] = source;
    }
    const info = {
      valid,
      issues,
      node: root.id,
      format,
      layout,
      ...(format === 'json' ? {} : { framework: formats[format].framework, css: cssOption(format) })
    };
    if (!out) {
      print({ ...info, files, assets });
      return;
    }
    const dir = resolve(out);
    await mkdir(dirname(dir), { recursive: true });
    await mkdir(dir);
    for (const [name, body] of Object.entries(output.files))
      await writeFile(join(dir, name), body, { flag: 'wx' });
    for (const [name, source] of Object.entries(assets)) {
      const dest = join(dir, name);
      await mkdir(dirname(dest), { recursive: true });
      await copyFile(source, dest);
    }
    print({
      ...info,
      out: dir,
      files: [...Object.keys(output.files), ...Object.keys(output.assets)]
    });
  }
};
