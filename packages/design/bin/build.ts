import type { Argv } from 'yargs';

import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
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
    const projects = await scan(directory, filename, fontDirectory, 'build');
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
        files.some((e) => !e.isFile() || !/^(?:core-design|\d+)\.json$/.test(e.name)))
    )
      throw new Error('Unexpected files in output directory');
    const { staticViewer } = await import('../src/server/viewer.ts');
    const html = await staticViewer();
    const manifest = projects.map(({ key, file }, index) => ({
      key,
      name: file.name,
      path: `./projects/${index}.json`
    }));
    for (const [index, project] of projects.entries())
      await writeFile(join(data, `${index}.json`), JSON.stringify(project));
    await writeFile(join(data, 'core-design.json'), JSON.stringify(manifest));
    await writeFile(join(output, 'index.html'), html);
    for (const file of files)
      if (Number.parseInt(file.name, 10) >= projects.length) await unlink(join(data, file.name));
    print({ out: output, projects: projects.length });
  }
};
