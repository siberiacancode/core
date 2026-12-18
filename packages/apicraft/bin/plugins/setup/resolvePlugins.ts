import type { ApicraftParsedOption } from '../../schemas';
import type { ApicraftClientPlugin } from './defineConfig';

// Temporary stub until the built-in plugins are connected to the new engine.
export const resolvePlugins = (_option: ApicraftParsedOption): ApicraftClientPlugin[] => [];
