import type { ResolvePlugins } from '../engine/types';

import { defineAxiosPlugin } from './axios';
import { defineFakerPlugin } from './faker';
import { defineFetchesPlugin } from './fetches';
import { defineOfetchPlugin } from './ofetch';
import { defineTanstackPlugin } from './tanstack';
import { defineTypeScriptPlugin } from './typescript';
import { defineValibotPlugin } from './valibot';
import { defineZodPlugin } from './zod';

const clients = {
  axios: defineAxiosPlugin,
  fetches: defineFetchesPlugin,
  ofetch: defineOfetchPlugin
};

export const resolvePlugins: ResolvePlugins = ({ plugins, instance, output }) => {
  const typeOptions = plugins?.find(
    (plugin) => typeof plugin === 'object' && plugin.name === 'typescript'
  );
  const result = [defineTypeScriptPlugin(typeOptions ?? {})];
  const client = typeof instance === 'string' ? { name: instance } : instance;
  const indexNames =
    typeof output === 'object' && output.indexFile === false ? undefined : new Set<string>();
  for (const value of plugins ?? []) {
    const options = typeof value === 'string' ? { name: value } : value;
    if (options.name === 'zod') result.push(defineZodPlugin({ ...options, indexNames }));
    if (options.name === 'valibot') result.push(defineValibotPlugin({ ...options, indexNames }));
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
