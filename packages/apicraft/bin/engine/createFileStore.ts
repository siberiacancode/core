import path from 'node:path';
import ts from 'typescript';

import type { GeneratedFile } from './types';

const INVALID_SEGMENT = /[<>:"|?*\r\n\0]|[. ]$/;
const DEVICE_NAME = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;

export const createFileStore = () => {
  const files = new Map<string, string>();
  const exports: string[] = [];
  const names = new Set<string>();
  const printer = ts.createPrinter({ newLine: ts.NewLineKind.LineFeed });

  const createFile = (name: string, exportFromIndex = true): GeneratedFile => {
    const relative = path.posix.normalize(name.replaceAll('\\', '/'));
    const moduleName = `${relative}.gen`;
    const file = `${moduleName}.ts`;
    const segments = relative.split('/');
    if (
      path.posix.isAbsolute(relative) ||
      segments.some(
        (segment) => !segment || INVALID_SEGMENT.test(segment) || DEVICE_NAME.test(segment)
      )
    ) {
      throw new Error(`Invalid generated path: ${name}`);
    }

    // Case-insensitive volumes can treat different Unicode spellings as the same file.
    const key = file.normalize('NFC').toLowerCase();
    if (names.has(key)) throw new Error(`Duplicate generated file: ${file}`);
    names.add(key);

    const source = ts.createSourceFile(file, '', ts.ScriptTarget.Latest);
    files.set(file, '');
    if (exportFromIndex) exports.push(moduleName);

    return {
      add(...statements) {
        if (!statements.length) return;
        const batch = ts.factory.updateSourceFile(source, statements);
        const text = printer.printFile(batch).trim();
        const previous = files.get(file);
        files.set(file, previous ? `${previous}\n\n${text}` : text);
      }
    };
  };

  return { files, exports, createFile };
};
