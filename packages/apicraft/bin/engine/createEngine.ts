import { resolvePlugins } from '../plugins/setup';
import { apicraftConfigSchema } from '../schemas';
import { createFiles } from './createFiles';
import { filterDocument } from './filterDocument';
import { generateContent } from './generateContent';
import { loadInput } from './loadInput';

export const createEngine = (config: unknown) => {
  const options = apicraftConfigSchema.parse(config);

  const generate = async () => {
    const outputs = [];
    for (const option of options) {
      const { input } = option;
      const source = typeof input === 'function' ? await input() : input;
      const document = await loadInput(source);
      const selection = filterDocument(document, option.filters);
      outputs.push(generateContent(selection, option, resolvePlugins(option)));
    }

    await createFiles(outputs);
  };

  return { options, generate };
};
