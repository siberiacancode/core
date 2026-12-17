import type { Argv } from 'yargs';

import type { Dependency } from './helpers';
import type { ApicraftConfig, GenerateApicraftOption } from './schemas';

import { apicraft } from '../src/utils/helpers/apicraft';
import { getConfig, installDependencies } from './helpers';
import { apicraftOptionSchema } from './schemas';

const getDependencies = (options: ApicraftConfig) => {
  const dependencies = new Set<Dependency>();
  for (const { instance, plugins } of options) {
    const name = typeof instance === 'string' ? instance : instance?.name;
    if (name) dependencies.add(name === 'fetches' ? '@siberiacancode/fetches' : name);
    for (const plugin of plugins ?? []) {
      const pluginName = typeof plugin === 'string' ? plugin : plugin.name;
      if (pluginName === 'faker') dependencies.add('@faker-js/faker');
      if (pluginName === 'zod' || pluginName === 'valibot') dependencies.add(pluginName);
      if (pluginName === 'tanstack') dependencies.add('@tanstack/react-query');
    }
  }
  return [...dependencies];
};

export const createGenerate = (run = apicraft) => ({
  command: ['$0', 'generate'],
  describe: 'Generate rest api content',
  builder: (yargs: Argv) =>
    yargs
      .option('input', { alias: 'i', type: 'string', description: 'OpenAPI file or URL' })
      .option('output', { alias: 'o', type: 'string', description: 'Path to output folder' })
      .option('config', { alias: 'c', type: 'string', description: 'Path to config file' }),
  handler: async (argv: GenerateApicraftOption) => {
    const options =
      argv.input || argv.output
        ? [apicraftOptionSchema.parse({ input: argv.input, output: argv.output })]
        : await getConfig(argv.config);
    await installDependencies(getDependencies(options));
    await run(options);
    console.info('\n🎉  Generation done! Thanks for using apicraft! 🎉');
  }
});
