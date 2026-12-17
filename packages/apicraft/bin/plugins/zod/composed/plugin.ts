import type { ZodPlugin } from '../types';

import { generateValidators } from '../../helpers/validators';
import { zod } from '../helpers/zod';

export const composedHandler = (plugin: ZodPlugin) => generateValidators(plugin, zod, true);
