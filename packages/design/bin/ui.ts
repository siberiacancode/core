import type { Argv } from 'yargs';

import { stat } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';

interface UiOptions {
  fonts?: string;
  input?: string;
  open?: boolean;
  port?: string;
}
export const ui = {
  command: 'ui [input]',
  describe: 'Open the local design viewer',
  builder: (args: Argv) =>
    args
      .positional('input', {
        type: 'string',
        default: 'designs',
        description: 'Directory or JSON file'
      })
      .option('fonts', { type: 'string', description: 'Directory of project fonts' })
      .option('port', { alias: 'p', type: 'string', description: 'Server port' })
      .option('open', { type: 'boolean', description: 'Open in the browser' }),
  handler: async ({ input = 'designs', fonts, port, open = false }: UiOptions) => {
    const path = resolve(input);
    const info = await stat(path);
    const fontDirectory = fonts ? resolve(fonts) : undefined;
    if (fontDirectory && !(await stat(fontDirectory)).isDirectory())
      throw new Error('Expected a font directory');
    if (!info.isDirectory() && (!info.isFile() || !path.endsWith('.json')))
      throw new Error('Expected a directory or a JSON document');
    if (port !== undefined && (!/^\d+$/.test(port) || Number(port) > 65535))
      throw new Error('Expected a port between 0 and 65535');
    const { createServer } = await import('vite');
    const { viewerConfig } = await import('../src/server/viewer.ts');
    const config = info.isDirectory()
      ? viewerConfig(path, undefined, { fonts: fontDirectory })
      : viewerConfig(dirname(path), basename(path), { fonts: fontDirectory });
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
  }
};
