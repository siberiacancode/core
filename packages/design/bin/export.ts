import type { Argv } from 'yargs';

import { Buffer } from 'node:buffer';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

import type { ProjectOptions } from './project.ts';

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
    const result = await loadProject(options);
    if (!result) return;
    const { pages, project, valid, issues } = result;
    const { node, out } = options;
    const scenes = pages.map((p) => ({ page: p, scene: project.pageScene(p.id) }));
    const roots = scenes.flatMap(({ scene }) => scene.roots);
    const root = node
      ? scenes.map(({ scene }) => scene.byId.get(node)).find(Boolean)
      : roots.length === 1
        ? roots[0]
        : undefined;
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
        : await generateCode(root, { ...formats[format], layout });
    const info = {
      valid,
      issues,
      node: root.id,
      format,
      layout,
      ...(format === 'json' ? {} : { framework: formats[format].framework, css: cssOption(format) })
    };
    if (!out) {
      print({ ...info, files: output.files, assets: output.assets });
      return;
    }
    const dir = resolve(out);
    await mkdir(dirname(dir), { recursive: true });
    await mkdir(dir);
    for (const [name, body] of Object.entries(output.files))
      await writeFile(join(dir, name), body, { flag: 'wx' });
    if (Object.keys(output.assets).length) await mkdir(join(dir, 'assets'));
    for (const [name, uri] of Object.entries(output.assets))
      await writeFile(join(dir, name), Buffer.from(uri.split(',')[1], 'base64'), { flag: 'wx' });
    print({
      ...info,
      out: dir,
      files: [...Object.keys(output.files), ...Object.keys(output.assets)]
    });
  }
};
