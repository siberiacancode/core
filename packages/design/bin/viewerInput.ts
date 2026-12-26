import { stat } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';

export const viewerInput = async (input: string, fonts?: string) => {
  const path = resolve(input);
  const info = await stat(path);
  const fontDirectory = fonts ? resolve(fonts) : undefined;
  if (fontDirectory && !(await stat(fontDirectory)).isDirectory())
    throw new Error('Expected a font directory');
  if (!info.isDirectory() && (!info.isFile() || !path.endsWith('.json')))
    throw new Error('Expected a directory or a JSON document');
  return info.isDirectory()
    ? { directory: path, fontDirectory }
    : { directory: dirname(path), filename: basename(path), fontDirectory };
};
