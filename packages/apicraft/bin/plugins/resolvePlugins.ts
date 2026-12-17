import type { ResolvePlugins } from '../engine/types';

import { defineTypeScriptPlugin } from './typescript';

export const resolvePlugins: ResolvePlugins = ({ plugins }) => {
  const options = plugins?.find(
    (plugin) => typeof plugin === 'object' && plugin.name === 'typescript'
  );
  return [defineTypeScriptPlugin(options ?? {})];
};
