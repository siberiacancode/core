import type { Argv } from 'yargs';

import { viewerInput } from './viewerInput.ts';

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
    const { directory, filename, fontDirectory } = await viewerInput(input, fonts);
    if (port !== undefined && (!/^\d+$/.test(port) || Number(port) > 65535))
      throw new Error('Expected a port between 0 and 65535');
    const { createServer } = await import('vite');
    const { viewerConfig } = await import('../src/server/viewer.ts');
    const config = viewerConfig(directory, filename, { fonts: fontDirectory });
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
