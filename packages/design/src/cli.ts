#!/usr/bin/env -S node --experimental-strip-types
import { Buffer } from 'node:buffer';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';

import { cssOption, formats, resolveFormat } from './formats.ts';
import { createDesignProject, generateCode, validateDesign } from './index.ts';

const usage = `core-design ui [directory|document.json] [--port 5173] [--open]
core-design validate|list|export <document.json|directory> [--variables path] [--page id] [--node id] [--framework html|react|vue] [--css plain|tailwind|modules] [--layout exact|adaptive] [--out new-directory]
HTML defaults to plain CSS. React and Vue default to Tailwind and also support CSS Modules.
Use --format json alone to export the source node.`;
const serve = async (input: string, port: string | undefined, open: boolean) => {
  const path = resolve(input);
  const info = await stat(path);
  if (!info.isDirectory() && (!info.isFile() || !path.endsWith('.json')))
    throw new Error('Expected a directory or a JSON document');
  if (port !== undefined && (!/^\d+$/.test(port) || Number(port) > 65535))
    throw new Error('Expected a port between 0 and 65535');
  const { createServer } = await import('vite');
  const { viewerConfig } = await import('./server/viewer.ts');
  const config = info.isDirectory()
    ? viewerConfig(path)
    : viewerConfig(dirname(path), basename(path));
  const server = await createServer({
    ...config,
    configFile: false,
    server: {
      ...config.server,
      open,
      port: port === undefined ? undefined : Number(port),
      strictPort: port !== undefined
    }
  });
  await server.listen();
  server.printUrls();
};
const print = (value: unknown) => process.stdout.write(`${JSON.stringify(value)}\n`);
async function load(path: string) {
  const text = await readFile(path, 'utf8');
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`${path} ${String(e)}`);
  }
}
async function run() {
  const { positionals, values: v } = parseArgs({
    allowPositionals: true,
    options: {
      port: { type: 'string' },
      open: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      variables: { type: 'string' },
      page: { type: 'string' },
      node: { type: 'string' },
      framework: { type: 'string' },
      css: { type: 'string' },
      format: { type: 'string', short: 'f' },
      layout: { type: 'string' },
      out: { type: 'string', short: 'o' }
    }
  });
  if (v.help) {
    process.stdout.write(`${usage}\n`);
    return;
  }
  const [command, input] = positionals;
  if (command === 'ui' && positionals.length <= 2)
    return serve(input ?? 'designs', v.port, v.open ?? false);
  if (positionals.length !== 2 || !['export', 'list', 'validate'].includes(command))
    throw new Error(usage);
  const path = (await stat(input)).isDirectory() ? join(input, 'document.json') : input;
  const data = await load(path);
  const meta = await load(v.variables ?? join(dirname(path), 'variables.json')).catch((e) => {
    if (!v.variables && e.code === 'ENOENT') return undefined;
    throw e;
  });
  const result = validateDesign(data, meta);
  const { valid, issues } = result;
  if (!result.valid) {
    print({ valid, issues });
    process.exitCode = 1;
    return;
  }
  const project = createDesignProject(result.file, result.meta);
  const pages = project.pages.filter((p) => !v.page || p.id === v.page);
  if (!pages.length) throw new Error(`Unknown page ${v.page}`);
  if (command === 'validate') {
    print({ valid, issues, pages: pages.map(({ id, name }) => ({ id, name })) });
    return;
  }
  const scenes = pages.map((p) => ({ page: p, scene: project.pageScene(p.id) }));
  if (command === 'list') {
    print({
      valid,
      issues,
      pages: scenes.map(({ page, scene }) => ({
        id: page.id,
        name: page.name,
        nodes: [...scene.byId.values()].map((n) => ({
          id: n.id,
          name: n.source.name,
          type: n.source.type,
          parent: n.parent?.id,
          component: n.component?.name
        }))
      }))
    });
    return;
  }
  const roots = scenes.flatMap(({ scene }) => scene.roots);
  const root = v.node
    ? scenes.map(({ scene }) => scene.byId.get(v.node!)).find(Boolean)
    : roots.length === 1
      ? roots[0]
      : undefined;
  if (!root)
    throw new Error(
      v.node ? `Unknown node ${v.node}` : 'Select a layer with --node id. Use list to find IDs.'
    );
  const format = resolveFormat(v);
  const layout = v.layout ?? 'exact';
  if (layout !== 'exact' && layout !== 'adaptive') throw new Error('Expected exact or adaptive');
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
  if (!v.out) {
    print({ ...info, files: output.files, assets: output.assets });
    return;
  }
  const dir = resolve(v.out);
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
run().catch((e) => {
  print({ valid: false, issues: [{ severity: 'error', path: '$', message: e.message }] });
  process.exitCode = 1;
});
