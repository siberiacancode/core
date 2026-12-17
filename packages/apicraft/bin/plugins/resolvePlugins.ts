import type { ResolvePlugins } from '../engine/types';

import { defineAxiosPlugin } from './axios';
import { defineFakerPlugin } from './faker';
import { defineFetchesPlugin } from './fetches';
import { defineOfetchPlugin } from './ofetch';
import { defineTanstackPlugin } from './tanstack';
import { defineTypeScriptPlugin } from './typescript';
import { defineZodPlugin } from './zod';

const clients = {
  axios: defineAxiosPlugin,
  fetches: defineFetchesPlugin,
  ofetch: defineOfetchPlugin
};

export const resolvePlugins: ResolvePlugins = ({ plugins, instance }) => {
  const options = plugins?.find(
    (plugin) => typeof plugin === 'object' && plugin.name === 'typescript'
  );
  const result = [defineTypeScriptPlugin(options ?? {})];
  const client = typeof instance === 'string' ? { name: instance } : instance;
  for (const value of plugins ?? []) {
    if (value === 'zod' || (typeof value === 'object' && value.name === 'zod'))
      result.push(defineZodPlugin(typeof value === 'string' ? {} : value));
    if (value === 'faker' || (typeof value === 'object' && value.name === 'faker'))
      result.push(defineFakerPlugin(typeof value === 'string' ? {} : value));
    if (value === 'tanstack') {
      if (!client) throw new Error('The tanstack plugin requires an HTTP instance');
      result.push(defineTanstackPlugin({}));
    }
  }
  if (client) result.push(clients[client.name](client));
  return result;
};
