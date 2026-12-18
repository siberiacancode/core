import type { Argv } from 'yargs';

import type { ApicraftGenerateOption } from './schemas';

import { createEngine } from './engine/createEngine';
import { getConfig, installDependencies } from './helpers';

export const generate = {
  command: ['$0', 'generate'],
  describe: 'Generate rest api content',
  builder: (yargs: Argv) =>
    yargs
      .option('input', {
        alias: 'i',
        type: 'string',
        description: 'OpenAPI file or URL'
      })
      .option('output', {
        alias: 'o',
        type: 'string',
        description: 'Path to output folder'
      })
      .option('config', {
        alias: 'c',
        type: 'string',
        description: 'Path to config file'
      }),
  handler: async (argv: ApicraftGenerateOption) => {
    const config =
      !!argv.input || !!argv.output
        ? [{ input: argv.input, output: argv.output }]
        : await getConfig(argv.config);

    const engine = createEngine(config);
    await installDependencies(engine.options);
    await engine.generate();
    console.info('\n🎉  Generation done! Thanks for using apicraft! 🎉');
  }
};
