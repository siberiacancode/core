import type { ApicraftParsedOption } from '../../schemas';
import type { ApicraftClientPlugin } from './defineConfig';

import { defineTypeScriptPlugin } from '../typescript';

export const resolvePlugins = ({ plugins }: ApicraftParsedOption): ApicraftClientPlugin[] => {
  const options = plugins?.find(
    (plugin) => typeof plugin === 'object' && plugin.name === 'typescript'
  );
  return [defineTypeScriptPlugin(options ?? {})];
};
