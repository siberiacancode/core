import { definePluginConfig } from '../../engine/definePluginConfig';
import { handler } from './plugin';

const defaultConfig = {
  handler,
  name: 'axios'
};

export const defineAxiosPlugin = definePluginConfig(defaultConfig);
