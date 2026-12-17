import { definePluginConfig } from '../../engine/definePluginConfig';
import { handler } from './plugin';

export const defineTypeScriptPlugin = definePluginConfig({ name: 'typescript', handler });
