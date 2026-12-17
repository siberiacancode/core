import { definePluginConfig } from '../../engine/definePluginConfig';
import { handler } from './plugin';

export const defineZodPlugin = definePluginConfig({ name: 'zod', handler });
