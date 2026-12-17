import type { ValibotPlugin } from '../types';

import { generateValidators } from '../../helpers/validators';
import { valibot } from '../helpers/valibot';

export const standaloneHandler = (plugin: ValibotPlugin) => generateValidators(plugin, valibot);
