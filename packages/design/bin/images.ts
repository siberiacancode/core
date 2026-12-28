import type { Argv } from 'yargs';

import { lstat, mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

import { readImageFills } from '../src/engine/images.ts';
import { assetName, imageExtension } from '../src/server/assets.ts';
import { print } from './project.ts';

export const images = {
  command: 'images <input>',
  describe: 'Download trusted Figma image URLs to files and write a local images.json',
  builder: (args: Argv) =>
    args
      .positional('input', {
        type: 'string',
        demandOption: true,
        description: 'Figma image fills response'
      })
      .option('out', {
        type: 'string',
        alias: 'o',
        demandOption: true,
        description: 'New images.json path'
      }),
  handler: async ({ input, out }: { input: string; out: string }) => {
    if (
      await lstat(out).catch((error) => {
        if (error.code !== 'ENOENT') throw error;
      })
    )
      throw Object.assign(new Error(`Output already exists: ${out}`), { code: 'EEXIST' });
    const response = JSON.parse(await readFile(input, 'utf8'));
    const urls = readImageFills(response);
    const directory = resolve(dirname(out), 'images');
    await mkdir(directory, { recursive: true });
    if ((await realpath(directory)) !== join(await realpath(dirname(out)), 'images'))
      throw new Error('Symlinks are unsupported');
    const paths = new Map<string, string>();
    const images: Record<string, string> = Object.create(null);
    for (const [ref, url] of Object.entries(urls)) {
      if (!url.startsWith('https://')) throw new Error(`Expected a Figma HTTPS URL for ${ref}`);
      let path = paths.get(url);
      if (!path) {
        const result = await fetch(url, { signal: AbortSignal.timeout(30000), redirect: 'error' });
        if (!result.ok) throw new Error(`Image download failed (HTTP ${result.status})`);
        const bytes = new Uint8Array(await result.arrayBuffer());
        const name = assetName(bytes, imageExtension(bytes));
        const dest = join(directory, name);
        try {
          await writeFile(dest, bytes, { flag: 'wx' });
        } catch (error) {
          if (
            (error as NodeJS.ErrnoException).code !== 'EEXIST' ||
            (await realpath(dest)) !== join(await realpath(directory), name) ||
            !(await readFile(dest)).equals(bytes)
          )
            throw error;
        }
        path = `./images/${name}`;
        paths.set(url, path);
      }
      images[ref] = path;
    }
    await writeFile(
      out,
      `${JSON.stringify({ ...response, meta: { ...response.meta, images } }, null, 2)}\n`,
      { flag: 'wx' }
    );
    print({ out, count: Object.keys(images).length });
  }
};
