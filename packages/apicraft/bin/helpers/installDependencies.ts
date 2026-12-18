import * as prompts from '@clack/prompts';
import { isPackageExists } from 'local-pkg';

import type { ApicraftConfig } from '../schemas';

const PLUGIN_DEPENDENCIES = [
  { plugin: 'axios', name: 'axios', version: '^1.13.6' },
  { plugin: 'ofetch', name: 'ofetch', version: '^1.5.1' },
  { plugin: 'fetches', name: '@siberiacancode/fetches', version: '^1.14.1' },
  { plugin: 'tanstack', name: '@tanstack/react-query', version: '^5.90.21' },
  { plugin: 'faker', name: '@faker-js/faker', version: '^10.0.0' }
] as const;

export const installDependencies = async (config: ApicraftConfig) => {
  const entries = config.flatMap(({ instance, plugins = [] }) => [instance, ...plugins]);
  const names = new Set(entries.map((entry) => (typeof entry === 'string' ? entry : entry?.name)));
  const missing = PLUGIN_DEPENDENCIES.filter(
    ({ plugin, name }) => names.has(plugin) && !isPackageExists(name)
  );
  if (!missing.length) return;

  const packages = missing.map(({ name }) => name).join(', ');
  const confirmed = await prompts.confirm({
    message: `Additional dependencies are required: ${packages}. Do you want to install them?`
  });
  if (confirmed !== true) return;

  const spinner = prompts.spinner();
  spinner.start('Installing required dependencies');

  const { installPackage } = await import('@antfu/install-pkg');
  await installPackage(missing.map(({ name, version }) => `${name}@${version}`));

  spinner.stop('Installation finished');
};
