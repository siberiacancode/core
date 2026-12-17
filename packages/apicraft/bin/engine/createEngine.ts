import type { ApicraftConfig } from '../schemas';
import type { ResolvePlugins } from './types';

import { apicraftConfigSchema } from '../schemas';
import { filterDocument } from './filterDocument';
import { loadInputs } from './loadInputs';
import { renderOutput } from './renderOutput';
import { writeOutput } from './writeOutput';

export const createEngine = (resolvePlugins: ResolvePlugins) => ({
  async generate(config: ApicraftConfig, trackFile?: (file: string) => void) {
    const outputs = [];
    for (const option of apicraftConfigSchema.parse(config)) {
      const document = await loadInputs(option.input, trackFile);
      const selection = filterDocument(document, option.filters);
      outputs.push(renderOutput(selection, option, resolvePlugins(option)));
    }

    // Render all clients before replacing any previous output.
    await writeOutput(outputs);
  }
});
