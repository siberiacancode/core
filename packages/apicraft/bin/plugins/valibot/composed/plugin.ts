import type { ValibotPlugin } from '../types';

import { generateValidators } from '../../helpers/validators';
import { valibot } from '../helpers/valibot';

export const composedHandler = (plugin: ValibotPlugin) => generateValidators(plugin, valibot, true);
