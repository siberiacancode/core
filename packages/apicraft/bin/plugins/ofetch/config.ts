import { definePluginConfig } from '../../engine/definePluginConfig';
import { handler } from './plugin';

const defaultConfig = {
  handler,
  name: 'ofetch'
};

export const defineOfetchPlugin = definePluginConfig(defaultConfig);
