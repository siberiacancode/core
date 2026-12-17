import type { ApicraftConfig } from '../../../bin/schemas';

import { createEngine } from '../../../bin/engine/createEngine';
import { resolvePlugins } from '../../../bin/plugins/resolvePlugins';

export const defineConfig = (config: ApicraftConfig): ApicraftConfig => config;

export const apicraft = (config: ApicraftConfig) => createEngine(resolvePlugins).generate(config);
