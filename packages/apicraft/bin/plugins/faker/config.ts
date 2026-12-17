import { definePluginConfig } from '../../engine/definePluginConfig';
import { handler } from './plugin';

const defaultConfig = {
  handler,
  name: 'faker'
};

export const defineFakerPlugin = definePluginConfig(defaultConfig);
