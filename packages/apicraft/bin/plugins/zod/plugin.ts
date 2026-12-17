import type { ZodPlugin } from './types';

import { classHandler } from './class/plugin';
import { composedHandler } from './composed/plugin';
import { standaloneHandler } from './standalone/plugin';

export const handler = (plugin: ZodPlugin) => {
  const { groupBy } = plugin.config;
  if (groupBy === 'paths' || groupBy === 'tags') return composedHandler(plugin);
  if (groupBy === 'class') return classHandler(plugin);
  return standaloneHandler(plugin);
};
