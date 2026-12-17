import { definePluginConfig } from '../../engine/definePluginConfig';
import { handler } from './plugin';

const defaultConfig = {
  handler,
  name: 'fetches'
};

export const defineFetchesPlugin = definePluginConfig(defaultConfig);
