import process from 'node:process';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';

import packageJson from '../package.json' with { type: 'json' };
import { build } from './build.ts';
import { exportDesign } from './export.ts';
import { images } from './images.ts';
import { list } from './list.ts';
import { ui } from './ui.ts';
import { validate } from './validate.ts';

export const cli = async () =>
  yargs(hideBin(process.argv))
    .scriptName('core-design')
    .usage('Usage: $0 <command> [options]')
    .command(ui)
    .command(build)
    .command(validate)
    .command(list)
    .command(images)
    .command(exportDesign)
    .demandCommand(1)
    .strict()
    .epilogue('More info: https://github.com/siberiacancode/core/tree/main/packages/design#readme')
    .version(packageJson.version)
    .alias('v', 'version')
    .help()
    .alias('h', 'help')
    .fail((message, error) => {
      throw error ?? new Error(message);
    })
    .parseAsync();
