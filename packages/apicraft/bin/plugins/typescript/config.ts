import { defineConfig } from '../setup/defineConfig';
import { handler } from './plugin';

export const defineTypeScriptPlugin = defineConfig({ name: 'typescript', handler });
