import process from 'node:process';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';

import { generate } from './generate';

export const cli = async () =>
  yargs(hideBin(process.argv))
    .scriptName('apicraft')
    .usage('Usage: $0 [args]')
    .command(generate)
    .epilogue('More info: https://github.com/siberiacancode/core/apicraft#readme')
    .version()
    .alias('v', 'version')
    .help()
    .alias('h', 'help')
    .fail((message, error) => {
      throw error ?? new Error(message);
    })
    .parseAsync();
