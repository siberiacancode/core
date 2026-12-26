import type { Argv } from 'yargs';

import { Buffer } from 'node:buffer';
import { readFile, writeFile } from 'node:fs/promises';

import { embedImageFills } from '../src/engine/images.ts';
import { print } from './project.ts';

export const images = {
  command: 'images <input>',
  describe: 'Download trusted Figma image URLs into a new offline images.json',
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
    const response = JSON.parse(await readFile(input, 'utf8'));
    const bytes = await embedImageFills(response, async (url) => {
      const result = await fetch(url, { signal: AbortSignal.timeout(30000), redirect: 'error' });
      if (!result.ok) throw new Error(`Image download failed (HTTP ${result.status})`);
      return Buffer.from(await result.arrayBuffer()).toString('base64');
    });
    const images = Object.fromEntries(
      Object.entries(bytes).map(([ref, data]) => [
        ref,
        `data:image/${data.startsWith('iVBOR') ? 'png' : 'jpeg'};base64,${data}`
      ])
    );
    await writeFile(out, JSON.stringify({ error: false, status: 200, meta: { images } }), {
      flag: 'wx'
    });
    print({ out, count: Object.keys(images).length });
  }
};
