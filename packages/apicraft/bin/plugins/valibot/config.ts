import { definePluginConfig } from '../../engine/definePluginConfig';
import { handler } from './plugin';

export const defineValibotPlugin = definePluginConfig({ name: 'valibot', handler });
