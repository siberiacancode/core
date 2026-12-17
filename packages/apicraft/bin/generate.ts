import type { Argv } from 'yargs';

import type { Dependency } from './helpers';
import type { ApicraftConfig, GenerateApicraftOption } from './schemas';

import { createEngine } from './engine/createEngine';
import { configPath, getConfig, installDependencies } from './helpers';
import { resolvePlugins } from './plugins/resolvePlugins';
import { apicraftOptionSchema } from './schemas';
import { watch } from './watch';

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

export const createGenerate = (run = createEngine(resolvePlugins).generate) => ({
  command: ['$0', 'generate'],
  describe: 'Generate rest api content',
  builder: (yargs: Argv) =>
    yargs
      .option('watch', {
        alias: 'w',
        type: 'boolean',
        description: 'Regenerate when the config, its imports or local OpenAPI files change'
      })
      .option('input', { alias: 'i', type: 'string', description: 'OpenAPI file or URL' })
      .option('output', { alias: 'o', type: 'string', description: 'Path to output folder' })
      .option('config', { alias: 'c', type: 'string', description: 'Path to config file' }),
  handler: async (argv: GenerateApicraftOption) => {
    const file = argv.input || argv.output ? undefined : configPath(argv.config);
    const load = async () =>
      file
        ? getConfig(file)
        : [apicraftOptionSchema.parse({ input: argv.input, output: argv.output })];
    const generate = async (options: ApicraftConfig, trackFile?: (file: string) => void) => {
      await installDependencies(getDependencies(options));
      await run(options, trackFile);
      console.info('\n🎉  Generation done! Thanks for using apicraft! 🎉');
    };

    if (argv.watch) return watch(file, load, generate);
    await generate(await load());
  }
});
