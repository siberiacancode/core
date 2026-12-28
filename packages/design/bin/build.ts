import type { Argv } from 'yargs';

import { copyFile, mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import { scan } from '../src/server/plugin.ts';
import { print } from './project.ts';
import { viewerInput } from './viewerInput.ts';

interface BuildOptions {
  fonts?: string;
  input?: string;
  out?: string;
}

export const build = {
  command: 'build [input]',
  describe: 'Build a static design viewer',
  builder: (args: Argv) =>
    args
      .positional('input', {
        type: 'string',
        default: 'designs',
        description: 'Directory or JSON file'
      })
      .option('fonts', { type: 'string', description: 'Directory of project fonts' })
      .option('out', {
        alias: 'o',
        type: 'string',
        default: 'dist',
        description: 'Output directory'
      }),
  handler: async ({ input = 'designs', fonts, out = 'dist' }: BuildOptions) => {
    const { directory, filename, fontDirectory } = await viewerInput(input, fonts);
    const assets = new Map<string, string>();
    const projects = await scan(directory, filename, fontDirectory, 'build', (path, name) => {
      assets.set(name, path);
      return `./projects/${name}`;
    });
    if (!projects.length) throw new Error('No design projects found');
    const invalid = projects.find((project) => project.error);
    if (invalid) throw new Error(`${invalid.key}: ${invalid.error}`);
    const output = resolve(out);
    const data = join(output, 'projects');
    await mkdir(output, { recursive: true });
    const entries = await readdir(output, { withFileTypes: true });
    const managed =
      entries.length === 2 &&
      entries.some((e) => e.isFile() && e.name === 'index.html') &&
      entries.some((e) => e.isDirectory() && e.name === 'projects');
    if (entries.length && !managed)
      throw new Error('Expected an empty directory or a previous Core Design build');
    await mkdir(data, { recursive: true });
    const files = await readdir(data, { withFileTypes: true });
    if (
      managed &&
      (!files.some((e) => e.name === 'core-design.json') ||
        files.some(
          (e) =>
            !e.isFile() ||
            !/^(?:(?:core-design|\d+(?:\.(?:images|fonts))?)\.json|[a-f0-9]{64}\.(?:png|jpe?g|woff2?|ttf|otf))$/.test(
              e.name
            )
        ))
    )
      throw new Error('Unexpected files in output directory');
    const { staticViewer } = await import('../src/server/viewer.ts');
    const html = await staticViewer();
    const remaining = new Set(files.map((file) => file.name));
    const write = async (name: string, value: unknown) => {
      await writeFile(join(data, name), JSON.stringify(value));
      remaining.delete(name);
      return `./projects/${name}`;
    };
    for (const [name, path] of assets) {
      await copyFile(path, join(data, name));
      remaining.delete(name);
    }
    const manifest = [];
    for (const [index, project] of projects.entries()) {
      const {
        file: { images, ...file },
        fontCss,
        ...info
      } = project;
      manifest.push({
        key: info.key,
        name: file.name,
        path: await write(`${index}.json`, { ...info, file }),
        images: images && (await write(`${index}.images.json`, images)),
        fonts: fontCss ? await write(`${index}.fonts.json`, fontCss) : undefined
      });
    }
    await write('core-design.json', manifest);
    await writeFile(join(output, 'index.html'), html);
    for (const name of remaining) await unlink(join(data, name));
    print({ out: output, projects: projects.length });
  }
};
