import { definePluginConfig } from '../../engine/definePluginConfig';
import { handler } from './plugin';

const defaultConfig = {
  handler,
  name: 'tanstack'
};

export const defineTanstackPlugin = definePluginConfig(defaultConfig);
