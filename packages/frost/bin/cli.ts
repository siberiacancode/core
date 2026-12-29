import process from 'node:process';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';

import packageJson from '../package.json' with { type: 'json' };
import { severities } from '../src';
import { report } from './report';

const splitList = (value: string) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

export const cli = async (args = hideBin(process.argv)) => {
  const argv = yargs(args)
    .scriptName('frost')
    .usage('Usage: $0 [options]')
    .strict()
    .exitProcess(false)
    .parserConfiguration({ 'duplicate-arguments-array': false })
    .options({
      cwd: { type: 'string', requiresArg: true, description: 'Project directory' },
      json: { type: 'boolean', description: 'Write only JSON to stdout' },
      production: { type: 'boolean', description: 'Skip development roots' },
      include: {
        type: 'string',
        requiresArg: true,
        coerce: splitList,
        description: 'Include comma-separated package names'
      },
      exclude: {
        type: 'string',
        requiresArg: true,
        coerce: splitList,
        description: 'Exclude comma-separated package names'
      },
      'maturity-period': {
        type: 'number',
        requiresArg: true,
        description: 'Minimum release age in days'
      },
      'fail-on': {
        type: 'string',
        requiresArg: true,
        coerce: splitList,
        description: `Fail on selected levels: ${severities.join(', ')}`
      },
      registry: { type: 'string', requiresArg: true, description: 'npm registry base URL' },
      'osv-url': { type: 'string', requiresArg: true, description: 'OSV API base URL' }
    })
    .version(packageJson.version)
    .alias('v', 'version')
    .help()
    .alias('h', 'help')
    .epilogue(`More info:\n${packageJson.homepage}`)
    .fail((message, error) => {
      throw error ?? new Error(message);
    })
    .parseSync();

  if (argv.help || argv.version) return { code: 0, output: '' };

  return report({
    cwd: argv.cwd,
    production: argv.production,
    include: argv.include,
    exclude: argv.exclude,
    maturityPeriod: argv['maturity-period'],
    registry: argv.registry,
    osvUrl: argv['osv-url'],
    failOn: argv['fail-on'],
    json: argv.json
  });
};
