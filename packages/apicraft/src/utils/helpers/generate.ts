import type { ApicraftConfig } from '@/bin/schemas';

import { createEngine } from '@/bin/engine/createEngine';

export const generate = (config: ApicraftConfig) => createEngine(config).generate();
