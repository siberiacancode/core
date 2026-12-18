import path from 'node:path';

import type { ApicraftGeneratedContent, ApicraftSelection } from '@/src/types';

import type { ApicraftClientPlugin } from '../plugins/setup';
import type { ApicraftParsedOption } from '../schemas';

export const createFileStore = () => {
  const files = new Map<string, string>();
  const exports: string[] = [];

  const createFile = (name: string, exportFromIndex = true) => {
    const relative = path.posix.normalize(name.replaceAll('\\', '/'));
    const moduleName = `${relative}.gen`;
    const file = `${moduleName}.ts`;
    if (files.has(file)) throw new Error(`Duplicate generated file: ${file}`);

    files.set(file, '');
    if (exportFromIndex) exports.push(moduleName);

    return {
      add(content: string) {
        if (!content) return;
        const previous = files.get(file);
        files.set(file, previous ? `${previous}\n\n${content}` : content);
      }
    };
  };

  return { files, exports, createFile };
};

export const generateContent = (
  selection: ApicraftSelection,
  option: ApicraftParsedOption,
  plugins: ApicraftClientPlugin[]
): ApicraftGeneratedContent => {
  const { output, groupBy, nameBy, baseUrl } = option;
  const { files, exports, createFile } = createFileStore();

  for (const plugin of plugins) {
    plugin.handler({
      ...selection,
      config: { groupBy, nameBy, baseUrl, generateOutput: output.path },
      createFile: (name) => createFile(name, plugin.exportFromIndex)
    });
  }

  if (output.indexFile) {
    const lines = exports.map((name) => `export * from './${name.replaceAll("'", "\\'")}';`);
    files.set('index.ts', lines.join('\n') || 'export {};');
  }

  return { output, files };
};
