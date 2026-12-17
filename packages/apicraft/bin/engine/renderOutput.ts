import type { ApicraftOption } from '../schemas';
import type { filterDocument } from './filterDocument';
import type { ClientPlugin } from './types';

import { createFileStore } from './createFileStore';

export const renderOutput = (
  selection: ReturnType<typeof filterDocument>,
  option: ApicraftOption,
  plugins: ClientPlugin[]
) => {
  const output = typeof option.output === 'string' ? { path: option.output } : option.output;
  const { files, exports, createFile } = createFileStore();
  for (const plugin of plugins) {
    plugin.handler({
      ...selection,
      config: {
        groupBy: option.groupBy ?? 'standalone',
        nameBy: option.nameBy,
        baseUrl: option.baseUrl,
        generateOutput: output.path
      },
      createFile: (name) => createFile(name, plugin.exportFromIndex)
    });
  }

  if (output.indexFile !== false) {
    const lines = exports.map(
      (moduleName) => `export * from './${moduleName.replaceAll("'", "\\'")}';`
    );
    files.set('index.ts', lines.join('\n') || 'export {};');
  }

  return { output, files };
};
